import ExpoModulesCore
import ARKit
import CoreImage
import UIKit

// sやるゼ！ v4.0：LiDAR 対応端末で、画像・深度マップ・信頼度・カメラ内部パラメータを1フレームだけ取り出す。
// 端末内で JS に渡すだけで、保存・送信はしない（JS 側も破棄する）。
public class SyDepthModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SyDepth")

    Function("isSupported") { () -> Bool in
      return ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth)
    }

    View(SyDepthView.self) {
      Events("onStatus")
      AsyncFunction("capture") { (view: SyDepthView, promise: Promise) in
        view.capture(promise)
      }
      AsyncFunction("stop") { (view: SyDepthView) in
        view.stopSession()
      }
    }
  }
}

public class SyDepthView: ExpoView, ARSessionDelegate {
  private let sceneView = ARSCNView(frame: .zero)
  private let ciContext = CIContext(options: nil)
  private var running = false
  private var lastStatus = ""
  let onStatus = EventDispatcher()

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    sceneView.automaticallyUpdatesLighting = false
    sceneView.session.delegate = self
    addSubview(sceneView)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    sceneView.frame = bounds
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil { startSession() } else { stopSession() }
  }

  func startSession() {
    guard !running else { return }
    let config = ARWorldTrackingConfiguration()
    if ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
      config.frameSemantics = [.sceneDepth]
    }
    sceneView.session.run(config, options: [.resetTracking, .removeExistingAnchors])
    running = true
  }

  func stopSession() {
    guard running else { return }
    sceneView.session.pause()
    running = false
  }

  // 撮影の目安（距離）を JS に知らせる
  public func session(_ session: ARSession, didUpdate frame: ARFrame) {
    guard let depth = frame.sceneDepth else { return }
    let map = depth.depthMap
    CVPixelBufferLockBaseAddress(map, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(map, .readOnly) }
    let w = CVPixelBufferGetWidth(map), h = CVPixelBufferGetHeight(map)
    let row = CVPixelBufferGetBytesPerRow(map)
    guard let base = CVPixelBufferGetBaseAddress(map) else { return }
    let center = base.advanced(by: (h / 2) * row).assumingMemoryBound(to: Float32.self)[w / 2]
    let status = String(format: "%.2f", center)
    if status != lastStatus {
      lastStatus = status
      onStatus(["distanceM": Double(center)])
    }
  }

  func capture(_ promise: Promise) {
    guard let frame = sceneView.session.currentFrame else {
      promise.reject("E_NO_FRAME", "カメラの準備ができていません"); return
    }
    guard let sceneDepth = frame.sceneDepth else {
      promise.reject("E_NO_DEPTH", "この端末では深度を取得できません"); return
    }
    // 画像：縦持ちで見えるように時計回りに90°回して JPEG にする（JS 側は displayRotation=90 で座標をセンサー向きに戻す）
    let ci = CIImage(cvPixelBuffer: frame.capturedImage).oriented(.right)
    guard let cg = ciContext.createCGImage(ci, from: ci.extent),
          let jpeg = UIImage(cgImage: cg).jpegData(compressionQuality: 0.85) else {
      promise.reject("E_IMAGE", "画像を作成できません"); return
    }
    let imageW = CVPixelBufferGetWidth(frame.capturedImage)
    let imageH = CVPixelBufferGetHeight(frame.capturedImage)

    func copy(_ pb: CVPixelBuffer, bytesPerPixel: Int) -> (Data, Int, Int) {
      CVPixelBufferLockBaseAddress(pb, .readOnly)
      defer { CVPixelBufferUnlockBaseAddress(pb, .readOnly) }
      let w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb)
      let row = CVPixelBufferGetBytesPerRow(pb)
      var out = Data(capacity: w * h * bytesPerPixel)
      if let base = CVPixelBufferGetBaseAddress(pb) {
        for y in 0..<h { out.append(Data(bytes: base.advanced(by: y * row), count: w * bytesPerPixel)) }
      }
      return (out, w, h)
    }
    let (depthData, dw, dh) = copy(sceneDepth.depthMap, bytesPerPixel: 4)
    var confB64: String? = nil
    if let conf = sceneDepth.confidenceMap { confB64 = copy(conf, bytesPerPixel: 1).0.base64EncodedString() }

    let K = frame.camera.intrinsics // imageResolution（センサー向き）基準。K[列][行]
    var result: [String: Any] = [
      "image": jpeg.base64EncodedString(),
      "displayRotation": 90,
      "imageWidth": imageW, "imageHeight": imageH,
      "depth": depthData.base64EncodedString(), "depthWidth": dw, "depthHeight": dh,
      "fx": Double(K[0][0]), "fy": Double(K[1][1]), "cx": Double(K[2][0]), "cy": Double(K[2][1]),
    ]
    if let c = confB64 { result["confidence"] = c }
    promise.resolve(result)
  }
}
