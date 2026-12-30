import { CityName, Language, Place, VehicleType } from '../types';

export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

/**
 * Geographic positions of major Azad Kashmir towns & highway nodes
 * mapped into regional map percentages (x: West->East, y: North->South)
 * alongside real GPS coordinates (lat, lng) for accurate fallback distances.
 */
interface RoadNodeMeta {
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
}

export const AJK_ROAD_NODES: Record<string, RoadNodeMeta> = {
  Taobat: { lat: 34.677, lng: 74.716, mapX: 88, mapY: 10 },
  Kel: { lat: 34.832, lng: 74.353, mapX: 76, mapY: 13 },
  Sharda: { lat: 34.793, lng: 74.191, mapX: 66, mapY: 16 },
  Keran: { lat: 34.663, lng: 73.952, mapX: 54, mapY: 20 },
  Athmuqam: { lat: 34.572, lng: 73.897, mapX: 48, mapY: 25 },
  Pattika: { lat: 34.458, lng: 73.575, mapX: 34, mapY: 30 },
  Muzaffarabad: { lat: 34.37, lng: 73.471, mapX: 25, mapY: 36 },
  'Pir Chinasi': { lat: 34.39, lng: 73.56, mapX: 35, mapY: 35 },
  'Garhi Dupatta': { lat: 34.233, lng: 73.619, mapX: 39, mapY: 41 },
  'Hattian Bala': { lat: 34.169, lng: 73.743, mapX: 49, mapY: 44 },
  Chakothi: { lat: 34.113, lng: 73.882, mapX: 61, mapY: 47 },
  'Chatter Klass': { lat: 34.205, lng: 73.48, mapX: 22, mapY: 43 },
  'Kohala Bridge': { lat: 34.111, lng: 73.495, mapX: 21, mapY: 49 },
  Dhirkot: { lat: 34.035, lng: 73.583, mapX: 34, mapY: 53 },
  Bagh: { lat: 33.98, lng: 73.776, mapX: 50, mapY: 54 },
  'Forward Kahuta': { lat: 33.895, lng: 74.104, mapX: 74, mapY: 55 },
  Rawalakot: { lat: 33.858, lng: 73.76, mapX: 49, mapY: 62 },
  Banjosa: { lat: 33.811, lng: 73.816, mapX: 56, mapY: 64 },
  Abbaspur: { lat: 33.814, lng: 73.978, mapX: 71, mapY: 63 },
  Hajira: { lat: 33.772, lng: 73.896, mapX: 64, mapY: 68 },
  Mandhole: { lat: 33.736, lng: 73.858, mapX: 61, mapY: 71 },
  Madarpur: { lat: 33.745, lng: 73.94, mapX: 68, mapY: 70 },
  Sehra: { lat: 33.702, lng: 73.91, mapX: 65, mapY: 74 },
  'Tatta Pani': { lat: 33.61, lng: 73.945, mapX: 67, mapY: 77 },
  Palandri: { lat: 33.715, lng: 73.686, mapX: 42, mapY: 70 },
  'Azad Pattan': { lat: 33.733, lng: 73.582, mapX: 29, mapY: 69 },
  Sehnsa: { lat: 33.532, lng: 73.767, mapX: 44, mapY: 79 },
  Kotli: { lat: 33.516, lng: 73.902, mapX: 62, mapY: 81 },
  Nakyal: { lat: 33.485, lng: 74.084, mapX: 78, mapY: 82 },
  'Khui Ratta': { lat: 33.36, lng: 73.994, mapX: 70, mapY: 87 },
  Dadyal: { lat: 33.347, lng: 73.694, mapX: 41, mapY: 84 },
  Chakswari: { lat: 33.258, lng: 73.776, mapX: 46, mapY: 88 },
  Mirpur: { lat: 33.148, lng: 73.751, mapX: 40, mapY: 92 },
  Mangla: { lat: 33.132, lng: 73.642, mapX: 30, mapY: 93 },
  Bhimber: { lat: 32.975, lng: 74.079, mapX: 66, mapY: 95 },
  Baghsar: { lat: 33.047, lng: 74.205, mapX: 79, mapY: 93 },
  Devigali: { lat: 33.796, lng: 73.936, mapX: 67, mapY: 66 },
  Thorar: { lat: 33.854, lng: 73.671, mapX: 41, mapY: 63 },
  Khaigala: { lat: 33.851, lng: 73.816, mapX: 55, mapY: 62 },
  Trarkhel: { lat: 33.784, lng: 73.763, mapX: 48, mapY: 67 },
  Charhoi: { lat: 33.394, lng: 73.927, mapX: 64, mapY: 85 },
  Barnala: { lat: 32.893, lng: 74.245, mapX: 72, mapY: 96 },
  Samahni: { lat: 33.084, lng: 74.161, mapX: 75, mapY: 91 },
  Islamgarh: { lat: 33.191, lng: 73.841, mapX: 48, mapY: 90 },
  Chikar: { lat: 34.142, lng: 73.681, mapX: 45, mapY: 46 },
  Chinari: { lat: 34.158, lng: 73.829, mapX: 55, mapY: 45 },
  Lepa: { lat: 34.316, lng: 73.855, mapX: 59, mapY: 39 },
  Pothi: { lat: 33.779, lng: 73.911, mapX: 65, mapY: 67 },
  'Beri Gali': { lat: 33.785, lng: 73.923, mapX: 66, mapY: 66 },
  'Danna Hajira': { lat: 33.790, lng: 73.932, mapX: 67, mapY: 65 },
  'Tanda Bazar': { lat: 33.795, lng: 73.941, mapX: 68, mapY: 65 },
  Taroti: { lat: 33.801, lng: 73.953, mapX: 69, mapY: 64 },
  Chaffar: { lat: 33.808, lng: 73.966, mapX: 70, mapY: 64 },
  // Major Pakistan Intercity Hubs
  Islamabad: { lat: 33.6844, lng: 73.0479, mapX: 8, mapY: 68 },
  Rawalpindi: { lat: 33.5651, lng: 73.0169, mapX: 9, mapY: 75 },
  Murree: { lat: 33.907, lng: 73.3943, mapX: 16, mapY: 57 },
  Abbottabad: { lat: 34.1688, lng: 73.2215, mapX: 10, mapY: 42 },
  Jhelum: { lat: 32.9425, lng: 73.7257, mapX: 38, mapY: 97 },
  'Wah Cantt': { lat: 33.7715, lng: 72.7511, mapX: 4, mapY: 64 },
  Lahore: { lat: 31.5204, lng: 74.3587, mapX: 68, mapY: 99 },
  Peshawar: { lat: 34.0151, lng: 71.5249, mapX: 2, mapY: 52 },
};

// Real-world Azad Kashmir road segment distances (in km)
const AJK_HIGHWAY_EDGES: Array<[string, string, number]> = [
  ['Muzaffarabad', 'Pir Chinasi', 32],
  ['Muzaffarabad', 'Pattika', 19],
  ['Pattika', 'Athmuqam', 59],
  ['Athmuqam', 'Keran', 18],
  ['Keran', 'Sharda', 40],
  ['Sharda', 'Kel', 19],
  ['Kel', 'Taobat', 38],
  ['Muzaffarabad', 'Garhi Dupatta', 24],
  ['Garhi Dupatta', 'Hattian Bala', 18],
  ['Garhi Dupatta', 'Chikar', 19],
  ['Hattian Bala', 'Chinari', 11],
  ['Chinari', 'Chakothi', 9],
  ['Hattian Bala', 'Chakothi', 20],
  ['Hattian Bala', 'Lepa', 46],
  ['Muzaffarabad', 'Chatter Klass', 22],
  ['Chatter Klass', 'Kohala Bridge', 16],
  ['Kohala Bridge', 'Dhirkot', 24],
  ['Dhirkot', 'Bagh', 26],
  ['Bagh', 'Forward Kahuta', 42],
  ['Bagh', 'Rawalakot', 46],
  ['Dhirkot', 'Rawalakot', 54],
  ['Kohala Bridge', 'Azad Pattan', 68],
  ['Rawalakot', 'Banjosa', 20],
  ['Rawalakot', 'Khaigala', 12],
  ['Khaigala', 'Hajira', 20],
  ['Rawalakot', 'Thorar', 22],
  ['Rawalakot', 'Palandri', 52],
  ['Palandri', 'Trarkhel', 22],
  ['Trarkhel', 'Rawalakot', 32],
  ['Palandri', 'Azad Pattan', 26],
  ['Rawalakot', 'Abbaspur', 44],
  ['Rawalakot', 'Hajira', 30],
  ['Hajira', 'Devigali', 11],
  ['Hajira', 'Pothi', 4],
  ['Pothi', 'Beri Gali', 3],
  ['Beri Gali', 'Danna Hajira', 3],
  ['Danna Hajira', 'Tanda Bazar', 4],
  ['Tanda Bazar', 'Taroti', 4],
  ['Taroti', 'Chaffar', 4],
  ['Chaffar', 'Abbaspur', 4],
  ['Hajira', 'Mandhole', 12],
  ['Hajira', 'Madarpur', 14],
  ['Hajira', 'Sehra', 18],
  ['Sehra', 'Tatta Pani', 8],
  ['Hajira', 'Tatta Pani', 26],
  ['Tatta Pani', 'Kotli', 28],
  ['Tatta Pani', 'Dadyal', 52],
  ['Azad Pattan', 'Sehnsa', 34],
  ['Sehnsa', 'Kotli', 38],
  ['Kotli', 'Nakyal', 42],
  ['Kotli', 'Khui Ratta', 35],
  ['Kotli', 'Charhoi', 24],
  ['Charhoi', 'Khui Ratta', 18],
  ['Kotli', 'Dadyal', 56],
  ['Kotli', 'Mirpur', 98],
  ['Dadyal', 'Chakswari', 22],
  ['Dadyal', 'Mirpur', 46],
  ['Chakswari', 'Islamgarh', 14],
  ['Islamgarh', 'Mirpur', 18],
  ['Chakswari', 'Mirpur', 36],
  ['Mirpur', 'Mangla', 18],
  ['Mirpur', 'Bhimber', 52],
  ['Bhimber', 'Barnala', 22],
  ['Bhimber', 'Samahni', 28],
  ['Samahni', 'Baghsar', 14],
  ['Bhimber', 'Baghsar', 42],
  // Pakistan Intercity Corridors (AJK <-> Islamabad / Rawalpindi / Lahore / KPK)
  ['Kohala Bridge', 'Murree', 34],
  ['Murree', 'Islamabad', 62],
  ['Azad Pattan', 'Islamabad', 78],
  ['Azad Pattan', 'Rawalpindi', 82],
  ['Hajira', 'Azad Pattan', 56],
  ['Muzaffarabad', 'Abbottabad', 74],
  ['Abbottabad', 'Islamabad', 120],
  ['Mirpur', 'Jhelum', 46],
  ['Jhelum', 'Rawalpindi', 112],
  ['Jhelum', 'Lahore', 168],
  ['Islamabad', 'Rawalpindi', 18],
  ['Islamabad', 'Wah Cantt', 38],
  ['Wah Cantt', 'Peshawar', 142],
  ['Islamabad', 'Lahore', 375],
];

const ADJ_LIST: Record<string, Array<{ to: string; km: number }>> = {};
AJK_HIGHWAY_EDGES.forEach(([u, v, km]) => {
  if (!ADJ_LIST[u]) ADJ_LIST[u] = [];
  if (!ADJ_LIST[v]) ADJ_LIST[v] = [];
  ADJ_LIST[u].push({ to: v, km });
  ADJ_LIST[v].push({ to: u, km });
});

export function resolveRoadNode(place: Pick<Place, 'name' | 'town' | 'city' | 'area'>): string {
  const n = place.name.toLowerCase();
  const a = place.area.toLowerCase();

  if (n.includes('islamabad') || a.includes('islamabad') || n.includes('faizabad') || n.includes('blue area') || n.includes('zero point')) return 'Islamabad';
  if (n.includes('rawalpindi') || a.includes('rawalpindi') || n.includes('pir wadhai') || n.includes('saddar rawalpindi')) return 'Rawalpindi';
  if (n.includes('murree') || a.includes('murree')) return 'Murree';
  if (n.includes('abbottabad') || a.includes('abbottabad')) return 'Abbottabad';
  if (n.includes('jhelum') || a.includes('jhelum')) return 'Jhelum';
  if (n.includes('wah cantt') || a.includes('wah cantt')) return 'Wah Cantt';
  if (n.includes('lahore') || a.includes('lahore')) return 'Lahore';
  if (n.includes('peshawar') || a.includes('peshawar')) return 'Peshawar';
  if (n.includes('kohala') || a.includes('kohala')) return 'Kohala Bridge';
  if (n.includes('chatter klass') || a.includes('chatter klass') || a.includes('chattar klass')) return 'Chatter Klass';
  if (n.includes('pir chinasi') || a.includes('pir chinasi')) return 'Pir Chinasi';
  if (n.includes('garhi dupatta')) return 'Garhi Dupatta';
  if (n.includes('pattika')) return 'Pattika';
  if (n.includes('chakothi')) return 'Chakothi';
  if (n.includes('chinari')) return 'Chinari';
  if (n.includes('chikar')) return 'Chikar';
  if (n.includes('lepa')) return 'Lepa';
  if (n.includes('keran')) return 'Keran';
  if (n.includes('kel') && !n.includes('arang') && !n.includes('trarkhel')) return 'Kel';
  if (n.includes('arang kel')) return 'Kel';
  if (n.includes('taobat')) return 'Taobat';
  if (n.includes('sharda')) return 'Sharda';
  if (n.includes('banjosa')) return 'Banjosa';
  if (n.includes('khaigala')) return 'Khaigala';
  if (n.includes('thorar')) return 'Thorar';
  if (n.includes('trarkhel')) return 'Trarkhel';
  if (n.includes('tanda') || a.includes('tanda')) return 'Tanda Bazar';
  if (n.includes('beri gali') || n.includes('bari gali') || a.includes('beri gali')) return 'Beri Gali';
  if (n.includes('taroti') || n.includes('kakrol') || a.includes('taroti')) return 'Taroti';
  if (n.includes('chaffar') || n.includes('chafar') || a.includes('chaffar')) return 'Chaffar';
  if (n.includes('pothi') || a.includes('pothi')) return 'Pothi';
  if (
    n.includes('danna') &&
    (place.town === 'Hajira' || place.town === 'Abbaspur' || a.includes('abbaspur') || a.includes('hajira'))
  ) {
    return 'Danna Hajira';
  }
  if (n.includes('devigali')) return 'Devigali';
  if (n.includes('tatta pani')) return 'Tatta Pani';
  if (n.includes('mandhole')) return 'Mandhole';
  if (n.includes('madarpur')) return 'Madarpur';
  if (n.includes('sehra')) return 'Sehra';
  if (n.includes('azad pattan')) return 'Azad Pattan';
  if (n.includes('charhoi')) return 'Charhoi';
  if (n.includes('islamgarh')) return 'Islamgarh';
  if (n.includes('mangla')) return 'Mangla';
  if (n.includes('barnala')) return 'Barnala';
  if (n.includes('samahni')) return 'Samahni';
  if (n.includes('baghsar')) return 'Baghsar';

  if (AJK_ROAD_NODES[place.town]) return place.town;
  if (AJK_ROAD_NODES[place.city]) return place.city;
  return 'Muzaffarabad';
}

function shortestRoadPath(
  startNode: string,
  endNode: string
): { km: number; path: string[] } | null {
  if (startNode === endNode) return { km: 0, path: [startNode] };
  if (!ADJ_LIST[startNode] || !ADJ_LIST[endNode]) return null;

  const dist: Record<string, number> = { [startNode]: 0 };
  const prev: Record<string, string | null> = { [startNode]: null };
  const visited = new Set<string>();
  const queue = [startNode];

  while (queue.length > 0) {
    queue.sort((a, b) => (dist[a] ?? Infinity) - (dist[b] ?? Infinity));
    const curr = queue.shift()!;
    if (curr === endNode) {
      const path: string[] = [];
      let cur: string | null = endNode;
      while (cur) {
        path.unshift(cur);
        cur = prev[cur] ?? null;
      }
      return { km: dist[curr], path };
    }
    if (visited.has(curr)) continue;
    visited.add(curr);

    for (const edge of ADJ_LIST[curr] || []) {
      const nextDist = (dist[curr] ?? Infinity) + edge.km;
      if (nextDist < (dist[edge.to] ?? Infinity)) {
        dist[edge.to] = nextDist;
        prev[edge.to] = curr;
        queue.push(edge.to);
      }
    }
  }
  return null;
}

function haversineKm(a: RoadNodeMeta, b: RoadNodeMeta): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function getShortestRoadPathLatLngs(
  a: Pick<Place, 'x' | 'y' | 'name' | 'town' | 'city' | 'area'> & { lat?: number; lng?: number },
  b: Pick<Place, 'x' | 'y' | 'name' | 'town' | 'city' | 'area'> & { lat?: number; lng?: number }
): Array<[number, number]> {
  const startLL = getPlaceLatLng(a);
  const endLL = getPlaceLatLng(b);
  const nodeA = resolveRoadNode(a);
  const nodeB = resolveRoadNode(b);
  if (nodeA === nodeB) {
    return [
      [startLL.lat, startLL.lng],
      [endLL.lat, endLL.lng],
    ];
  }

  const res = shortestRoadPath(nodeA, nodeB);
  if (!res || res.path.length <= 2) {
    return [
      [startLL.lat, startLL.lng],
      [endLL.lat, endLL.lng],
    ];
  }

  const waypoints: Array<[number, number]> = [[startLL.lat, startLL.lng]];
  for (let i = 1; i < res.path.length - 1; i++) {
    const meta = AJK_ROAD_NODES[res.path[i]];
    if (meta) waypoints.push([meta.lat, meta.lng]);
  }
  waypoints.push([endLL.lat, endLL.lng]);
  return waypoints;
}

export function calculateDistanceKm(
  a: Pick<Place, 'x' | 'y' | 'name' | 'town' | 'city' | 'area'> & { lat?: number; lng?: number },
  b: Pick<Place, 'x' | 'y' | 'name' | 'town' | 'city' | 'area'> & { lat?: number; lng?: number }
): number {
  const nodeA = resolveRoadNode(a);
  const nodeB = resolveRoadNode(b);

  if (nodeA === nodeB) {
    if (typeof a.lat === 'number' && typeof a.lng === 'number' && typeof b.lat === 'number' && typeof b.lng === 'number') {
      const km = haversineDistanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) * 1.35;
      return Math.max(0.8, Math.round(km * 10) / 10);
    }
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const localKm = Math.sqrt(dx * dx + dy * dy) * 0.14;
    return Math.max(0.8, Math.round(localKm * 10) / 10);
  }

  const graphRes = shortestRoadPath(nodeA, nodeB);
  // Add small intra-town offset based on relative local stop spread (0..3.5 km)
  const localSpread = Math.min(3.5, (Math.abs(a.x - 50) + Math.abs(b.x - 50)) * 0.04);

  if (graphRes !== null) {
    return Math.round((graphRes.km + localSpread) * 10) / 10;
  }

  const geoA = AJK_ROAD_NODES[nodeA];
  const geoB = AJK_ROAD_NODES[nodeB];
  if (geoA && geoB) {
    // Fallback mountain road multiplier (~1.75x straight-line distance in AJK hills)
    return Math.max(2, Math.round(haversineKm(geoA, geoB) * 1.75 * 10) / 10);
  }

  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.max(1.5, Math.round(Math.sqrt(dx * dx + dy * dy) * 0.28 * 10) / 10);
}

export function getTownCenterLatLng(town?: string, city?: CityName): { lat: number; lng: number } {
  const node =
    (town && AJK_ROAD_NODES[town]) ||
    (city && AJK_ROAD_NODES[city]) ||
    AJK_ROAD_NODES.Muzaffarabad;
  return { lat: node.lat, lng: node.lng };
}

export function getPlaceLatLng(
  place: Pick<Place, 'name' | 'town' | 'city' | 'area' | 'x' | 'y'> & { lat?: number; lng?: number }
): { lat: number; lng: number } {
  if (typeof place.lat === 'number' && typeof place.lng === 'number') {
    return { lat: place.lat, lng: place.lng };
  }
  const nodeName = resolveRoadNode(place);
  const meta =
    AJK_ROAD_NODES[nodeName] ||
    AJK_ROAD_NODES[place.town] ||
    AJK_ROAD_NODES[place.city] ||
    AJK_ROAD_NODES.Muzaffarabad;

  const isTownCore = nodeName === place.town || nodeName === place.city;
  const spreadLng = isTownCore ? 0.00038 : 0.00014;
  const spreadLat = isTownCore ? 0.00034 : 0.00012;

  return {
    lat: Number((meta.lat - (place.y - 50) * spreadLat).toFixed(5)),
    lng: Number((meta.lng + (place.x - 50) * spreadLng).toFixed(5)),
  };
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  return haversineKm(
    { lat: a.lat, lng: a.lng, mapX: 0, mapY: 0 },
    { lat: b.lat, lng: b.lng, mapX: 0, mapY: 0 }
  );
}

export function mapRoadNodeToCity(nodeName: string, fallback: CityName = 'Muzaffarabad'): CityName {
  if (
    [
      'Rawalakot',
      'Hajira',
      'Palandri',
      'Abbaspur',
      'Banjosa',
      'Tatta Pani',
      'Mandhole',
      'Madarpur',
      'Sehra',
      'Azad Pattan',
      'Devigali',
      'Thorar',
      'Khaigala',
      'Trarkhel',
      'Pothi',
      'Beri Gali',
      'Danna Hajira',
      'Tanda Bazar',
      'Taroti',
      'Chaffar',
    ].includes(nodeName)
  ) {
    return 'Rawalakot';
  }
  if (['Bagh', 'Dhirkot', 'Forward Kahuta'].includes(nodeName)) {
    return 'Bagh';
  }
  if (['Kotli', 'Sehnsa', 'Khui Ratta', 'Nakyal', 'Charhoi'].includes(nodeName)) {
    return 'Kotli';
  }
  if (
    ['Mirpur', 'Dadyal', 'Chakswari', 'Bhimber', 'Mangla', 'Baghsar', 'Barnala', 'Samahni', 'Islamgarh'].includes(
      nodeName
    )
  ) {
    return 'Mirpur';
  }
  if (
    [
      'Muzaffarabad',
      'Kohala Bridge',
      'Chatter Klass',
      'Garhi Dupatta',
      'Hattian Bala',
      'Chakothi',
      'Pattika',
      'Athmuqam',
      'Keran',
      'Sharda',
      'Kel',
      'Taobat',
      'Pir Chinasi',
      'Chikar',
      'Chinari',
      'Lepa',
    ].includes(nodeName)
  ) {
    return 'Muzaffarabad';
  }
  return fallback;
}

export function findNearestRoadNode(lat: number, lng: number): {
  nodeName: string;
  city: CityName;
  distanceKm: number;
} {
  let bestNode = 'Muzaffarabad';
  let bestDist = Infinity;
  for (const [nodeName, meta] of Object.entries(AJK_ROAD_NODES)) {
    const d = haversineDistanceKm({ lat, lng }, { lat: meta.lat, lng: meta.lng });
    if (d < bestDist) {
      bestDist = d;
      bestNode = nodeName;
    }
  }
  return {
    nodeName: bestNode,
    city: mapRoadNodeToCity(bestNode),
    distanceKm: bestDist,
  };
}

export function getRegionalMapPoint(
  place: Pick<Place, 'name' | 'town' | 'city' | 'area' | 'x' | 'y'>
): { x: number; y: number } {
  const node = resolveRoadNode(place);
  const meta = AJK_ROAD_NODES[node];
  if (!meta) return { x: place.x, y: place.y };
  // Slight offset by local stop coordinates so two stops in the same town remain distinct
  return {
    x: Math.max(6, Math.min(94, meta.mapX + (place.x - 50) * 0.05)),
    y: Math.max(6, Math.min(94, meta.mapY + (place.y - 50) * 0.05)),
  };
}

export function formatTravelDuration(distanceKm: number): string {
  const speedKmh = distanceKm >= 25 ? 44 : 26;
  const mins = Math.max(4, Math.round((distanceKm / speedKmh) * 60));
  if (mins < 60) return `~${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `~${hrs}h ${rem}m` : `~${hrs}h`;
}

export function formatTimeAgo(iso: string, lang: Language = 'en'): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return lang === 'ur' ? 'ابھی' : 'Just now';
  if (mins < 60) return lang === 'ur' ? `${mins} منٹ پہلے` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'ur' ? `${hrs} گھنٹے پہلے` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return lang === 'ur' ? `${days} دن پہلے` : `${days}d ago`;
}

export function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-PK', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function vehicleLabel(type: VehicleType, lang: Language = 'en'): string {
  const labels: Record<VehicleType, { en: string; ur: string }> = {
    bike: { en: 'Bike', ur: 'بائیک' },
    rickshaw: { en: 'Rickshaw', ur: 'رکشہ' },
    car: { en: 'Car', ur: 'کار' },
    ac_car: { en: 'AC Car', ur: 'اے سی کار' },
  };
  return labels[type][lang];
}

export function exportToCSV(
  filename: string,
  rows: Record<string, string | number | boolean | undefined>[]
): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const CITIES: CityName[] = ['Muzaffarabad', 'Mirpur', 'Kotli', 'Bagh', 'Rawalakot'];
