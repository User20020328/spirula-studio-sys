export interface SceneSymbolMeta {
  id: string
  category: string
  nameZh: string
  filename: string
  href: string
}

/** 精简分类映射到 UI 面板 */
export const SYMBOL_UI_GROUPS: { key: string; label: string; categories: string[] }[] = [
  { key: 'road', label: '道路', categories: ['道路标线'] },
  { key: 'vehicle', label: '车辆', categories: ['车辆'] },
  { key: 'direction', label: '方向', categories: ['方向标识'] },
  { key: 'trace', label: '痕迹', categories: ['现场痕迹'] },
  { key: 'basic', label: '基础图形', categories: ['交通设施', '环境设施', '人员', '测量标注', '其他对象'] },
]

export const SCENE_SYMBOLS: SceneSymbolMeta[] = [
  { id: 'vehicle_car_top', category: '车辆', nameZh: '小型汽车', filename: 'vehicle_car_top.svg', href: '/scene-symbols/vehicle_car_top.svg' },
  { id: 'vehicle_suv_top', category: '车辆', nameZh: 'SUV', filename: 'vehicle_suv_top.svg', href: '/scene-symbols/vehicle_suv_top.svg' },
  { id: 'vehicle_truck_top', category: '车辆', nameZh: '货车', filename: 'vehicle_truck_top.svg', href: '/scene-symbols/vehicle_truck_top.svg' },
  { id: 'vehicle_motorcycle_top', category: '车辆', nameZh: '摩托车', filename: 'vehicle_motorcycle_top.svg', href: '/scene-symbols/vehicle_motorcycle_top.svg' },
  { id: 'vehicle_bicycle_top', category: '车辆', nameZh: '自行车', filename: 'vehicle_bicycle_top.svg', href: '/scene-symbols/vehicle_bicycle_top.svg' },
  { id: 'vehicle_bus_top', category: '车辆', nameZh: '公交车', filename: 'vehicle_bus_top.svg', href: '/scene-symbols/vehicle_bus_top.svg' },
  { id: 'road_straight', category: '道路标线', nameZh: '直道', filename: 'road_straight.svg', href: '/scene-symbols/road_straight.svg' },
  { id: 'road_intersection', category: '道路标线', nameZh: '十字路口', filename: 'road_intersection.svg', href: '/scene-symbols/road_intersection.svg' },
  { id: 'road_crosswalk', category: '道路标线', nameZh: '人行横道', filename: 'road_crosswalk.svg', href: '/scene-symbols/road_crosswalk.svg' },
  { id: 'road_stop_line', category: '道路标线', nameZh: '停止线', filename: 'road_stop_line.svg', href: '/scene-symbols/road_stop_line.svg' },
  { id: 'road_curve', category: '道路标线', nameZh: '弯道', filename: 'road_curve.svg', href: '/scene-symbols/road_curve.svg' },
  { id: 'road_t_junction', category: '道路标线', nameZh: 'T形路口', filename: 'road_t_junction.svg', href: '/scene-symbols/road_t_junction.svg' },
  { id: 'north_arrow', category: '方向标识', nameZh: '指北针', filename: 'north_arrow.svg', href: '/scene-symbols/north_arrow.svg' },
  { id: 'view_direction', category: '方向标识', nameZh: '行驶方向', filename: 'view_direction.svg', href: '/scene-symbols/view_direction.svg' },
  { id: 'camera_position', category: '方向标识', nameZh: '拍摄点', filename: 'camera_position.svg', href: '/scene-symbols/camera_position.svg' },
  { id: 'evidence_point', category: '现场痕迹', nameZh: '基准点', filename: 'evidence_point.svg', href: '/scene-symbols/evidence_point.svg' },
  { id: 'evidence_skid_mark', category: '现场痕迹', nameZh: '制动痕迹', filename: 'evidence_skid_mark.svg', href: '/scene-symbols/evidence_skid_mark.svg' },
  { id: 'evidence_number_marker', category: '现场痕迹', nameZh: '编号标记', filename: 'evidence_number_marker.svg', href: '/scene-symbols/evidence_number_marker.svg' },
  { id: 'evidence_debris', category: '现场痕迹', nameZh: '散落物', filename: 'evidence_debris.svg', href: '/scene-symbols/evidence_debris.svg' },
  { id: 'traffic_cone', category: '交通设施', nameZh: '锥桶', filename: 'traffic_cone.svg', href: '/scene-symbols/traffic_cone.svg' },
  { id: 'barrier', category: '交通设施', nameZh: '护栏', filename: 'barrier.svg', href: '/scene-symbols/barrier.svg' },
  { id: 'person_standing', category: '人员', nameZh: '站立人员', filename: 'person_standing.svg', href: '/scene-symbols/person_standing.svg' },
]

export function symbolsForGroup(groupKey: string) {
  const group = SYMBOL_UI_GROUPS.find((g) => g.key === groupKey)
  if (!group) return SCENE_SYMBOLS
  return SCENE_SYMBOLS.filter((s) => group.categories.includes(s.category))
}
