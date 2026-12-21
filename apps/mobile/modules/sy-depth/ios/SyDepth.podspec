Pod::Spec.new do |s|
  s.name           = 'SyDepth'
  s.version        = '1.0.0'
  s.summary        = 'sやるゼ！ depth capture (ARKit sceneDepth)'
  s.description    = 'Captures an RGB frame, LiDAR depth map, confidence map and camera intrinsics. Nothing is stored.'
  s.license        = 'UNLICENSED'
  s.author         = 'GMS'
  s.homepage       = 'https://care.115en.com'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'ARKit', 'CoreImage'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
  s.source_files   = "**/*.{h,m,swift}"
end
