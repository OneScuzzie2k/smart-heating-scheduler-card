// Display-only data, scoped to the signed-in user. Never restore permissions,
// schedules, people, history or controller settings from browser storage.
const MAX_AGE = 30 * 60 * 1000;
const MAPPING_AGE = 30 * 24 * 60 * 60 * 1000;
function storage(kind) {try{return window[kind];}catch{return null;}}
function cacheStorageKey(card) {
  if(card._config?.demo || !card._config?.entry_id || !card._hass?.user?.id)return null;
  return `shs-mini-v1:${card._hass.user.id}:${card._config.entry_id}`;
}
export function saveMiniDisplay(card) {
  const cacheKey=cacheStorageKey(card);if(!cacheKey)return;
  try {
    const zones=card._data.zones.map(z=>({id:z.id,name:z.name,unit:z.unit,limits:z.limits,climate_entity:z.climate_entity,
      current_temperature:z.current_temperature,device_target:z.device_target}));
    const value=JSON.stringify({at:Date.now(),zones});
    for(const kind of ['sessionStorage','localStorage']){try{storage(kind)?.setItem(cacheKey,value);}catch{}}
  } catch {} // Storage can be disabled or full; live rendering still works.
}
export function readMiniDisplay(card) {
  const cacheKey=cacheStorageKey(card);if(!cacheKey)return null;
  try {
    // Persist the mapping across app launches, but never treat old values as live.
    const raw=storage('sessionStorage')?.getItem(cacheKey)??storage('localStorage')?.getItem(cacheKey);
    const data=JSON.parse(raw);
    if(!data || !Number.isFinite(data.at) || Date.now()-data.at<0 || Date.now()-data.at>MAPPING_AGE || !Array.isArray(data.zones))return null;
    const zone=card._config.zone_id?data.zones.find(z=>z.id===card._config.zone_id):data.zones[0];
    if(!zone || typeof zone.id!=='string' || typeof zone.name!=='string' || typeof zone.unit!=='string' || !zone.limits || !Number.isFinite(zone.limits.minimum) || !Number.isFinite(zone.limits.maximum) || zone.limits.maximum<=zone.limits.minimum)return null;
    if(![zone.current_temperature,zone.device_target].every(v=>v==null||Number.isFinite(v)))return null;
    const state=typeof zone.climate_entity==='string'&&zone.climate_entity.startsWith('climate.')?card._hass?.states?.[zone.climate_entity]:null;
    if(state&&!['unknown','unavailable'].includes(state.state)&&Number.isFinite(state.attributes?.current_temperature)&&Number.isFinite(state.attributes?.temperature))return {...zone,current_temperature:state.attributes.current_temperature,device_target:state.attributes.temperature,fromEntity:true};
    if(Date.now()-data.at>MAX_AGE)return null;
    return zone;
  } catch { return null; }
}
