// 機能フラグ。AI系は初期値すべて無効。サーバー側（services/assist）でも同じ判定を強制する。
export const FLAGS = {
  camera_local: true,
  ai_reference: false, // 承認後 true
  ai_vision_eval: false,
  ai_clinical_image: false,
} as const;
