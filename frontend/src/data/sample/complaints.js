/**
 * SAMPLE DATA ONLY — realistic fixtures for building the UI before the backend
 * exists. Nothing outside src/data/sample/ imports this file; the app reaches it
 * through sampleAdapter.js, and only when VITE_USE_SAMPLE_DATA !== 'false'.
 * The object shape here is the contract the real API should return in Phase 3.
 */
const ago = (hours) => new Date(Date.now() - hours * 3600e3).toISOString()
const clamp = (n) => Math.max(5, Math.min(99, Math.round(n)))

const RESOLUTION = {
  pothole: 'Road patched and compacted. Verified by ward engineer.',
  garbage: 'Waste cleared and bins serviced. Pickup schedule corrected.',
  streetlight: 'Faulty lamp and wiring replaced. Light tested after dusk.',
}
const LABEL = { pothole: 'Pothole', garbage: 'Garbage accumulation', streetlight: 'Broken streetlight' }

function build([id, category, title, description, status, score, duplicates, confidence, mine, lat, lng, address, hrs]) {
  const history = [
    { status: 'pending', at: ago(hrs), by: 'Citizen', note: 'Complaint submitted with photo and location.' },
    { status: 'pending', at: ago(hrs - 0.05), by: 'CivicSense AI', note: `Classified as ${LABEL[category].toLowerCase()} (${Math.round(confidence * 100)}% confidence) and scored for priority.` },
  ]
  if (status !== 'pending') history.push({ status: 'in_progress', at: ago(hrs * 0.6), by: 'Ward office', note: 'Assigned to the local field team.' })
  if (status === 'resolved') history.push({ status: 'resolved', at: ago(hrs * 0.25), by: 'Ward office', note: RESOLUTION[category] })

  return {
    id, title, description, category, status,
    priorityScore: score,
    priorityFactors: { severity: clamp(score + 6), traffic: clamp(score - 8), duplicates: clamp(duplicates * 14 + 20), age: clamp(hrs / 3) },
    duplicateCount: duplicates,
    aiConfidence: confidence,
    reporterId: mine ? 'u-demo' : 'u-other',
    photoUrl: null, // sample records have no photo; the UI renders an illustrated placeholder
    location: { lat, lng, address },
    submittedAt: ago(hrs),
    history,
  }
}

// [id, category, title, description, status, priority, duplicates, aiConfidence, mine, lat, lng, address, hoursAgo]
export const SAMPLE_COMPLAINTS = [
  ['CS-1042', 'pothole', 'Deep pothole at the bus stop', 'A 40 cm wide pothole has opened right at the bus stop. Two-wheelers swerve into the traffic lane to avoid it, especially after dark.', 'pending', 86, 3, 0.94, true, 12.9784, 77.6408, '80 Feet Rd, Indiranagar', 20],
  ['CS-1038', 'garbage', 'Overflowing bins behind the market', 'The bins have not been emptied for days and waste is spilling onto the lane. Stray animals are scattering it further.', 'in_progress', 72, 2, 0.91, true, 12.9352, 77.6245, '5th Block, Koramangala', 70],
  ['CS-1031', 'streetlight', 'Three lamps out near the park', 'Three consecutive lamps at the park entrance have been dark for over a week, which makes the evening walking track unsafe.', 'resolved', 48, 0, 0.88, true, 12.925, 77.5938, 'Jayanagar 4th Block', 190],
  ['CS-1027', 'pothole', 'Road cave-in after heavy rain', 'A section of the carriageway has caved in after last night’s rain. The hole is deep enough to damage a car axle.', 'in_progress', 91, 5, 0.97, true, 12.9121, 77.6446, 'HSR Layout, Sector 2', 120],
  ['CS-1019', 'garbage', 'Construction debris on the footpath', 'Bricks and cement bags have been dumped on the footpath, forcing pedestrians onto the main road.', 'resolved', 39, 1, 0.86, true, 12.9698, 77.7499, 'ITPL Main Rd, Whitefield', 340],
  ['CS-1046', 'streetlight', 'Flickering lamp at the junction', 'The lamp at the junction flickers on and off through the night, which is distracting for drivers.', 'pending', 33, 0, 0.79, true, 12.9716, 77.5946, 'MG Road Junction', 6],
  ['CS-1045', 'pothole', 'Potholes on the flyover approach', 'A string of potholes on the approach ramp causes sudden braking and has already led to a minor pile-up.', 'pending', 88, 4, 0.95, false, 13.0358, 77.597, 'Hebbal Flyover Approach', 9],
  ['CS-1044', 'garbage', 'Waste uncollected for four days', 'Door-to-door collection has skipped our street for four days and bags are piling up near the corner.', 'pending', 64, 2, 0.9, false, 13.0035, 77.5707, '8th Cross, Malleshwaram', 14],
  ['CS-1043', 'streetlight', 'Whole lane without lighting', 'Every lamp along the lane is off, so residents are walking home in complete darkness.', 'pending', 78, 6, 0.93, false, 12.9425, 77.5738, 'Bull Temple Rd, Basavanagudi', 17],
  ['CS-1041', 'pothole', 'Waterlogged pothole outside school', 'A large pothole fills with water and hides its depth right where children cross the road.', 'in_progress', 83, 2, 0.92, false, 12.9592, 77.6974, 'Marathahalli Bridge', 30],
  ['CS-1040', 'garbage', 'Garbage heap burning near the lake', 'Someone has set fire to a garbage heap beside the lake and the smoke is drifting over nearby homes.', 'pending', 81, 1, 0.89, false, 12.8399, 77.677, 'Electronic City, Phase 1', 36],
  ['CS-1036', 'streetlight', 'Damaged pole leaning over the road', 'A streetlight pole was hit by a truck and now leans towards the road, with wires hanging loose.', 'in_progress', 74, 1, 0.9, false, 12.9081, 77.5476, 'Banashankari 2nd Stage', 80],
  ['CS-1034', 'pothole', 'Patch repair crumbled again', 'The patch laid last month has crumbled and the same pothole is back, now larger than before.', 'resolved', 42, 0, 0.87, false, 12.9847, 77.5712, 'Seshadripuram Main Rd', 160],
  ['CS-1030', 'garbage', 'Overflowing bin near the bus depot', 'The public bin outside the depot overflows daily, and waste spreads across the pavement.', 'resolved', 35, 3, 0.9, false, 12.9767, 77.5713, 'Bus Depot Rd, Majestic', 210],
  ['CS-1029', 'streetlight', 'Dark pedestrian underpass', 'The underpass lights are dead, and people avoid using it after sunset.', 'pending', 69, 2, 0.85, false, 12.9609, 77.6387, 'Domlur Underpass', 44],
  ['CS-1025', 'pothole', 'Crater on the service road', 'A wide crater on the service road forces vehicles to cut into the main carriageway.', 'pending', 58, 1, 0.88, false, 12.9279, 77.6271, 'Koramangala Service Rd', 52],
  ['CS-1022', 'garbage', 'Dumped furniture blocking the lane', 'Old sofas and mattresses have been left in the lane, blocking access for autos and ambulances.', 'resolved', 28, 0, 0.83, false, 13.021, 77.555, 'Yeshwanthpur 1st Main', 260],
  ['CS-1017', 'pothole', 'Exposed rebar on the bridge deck', 'Concrete has broken away from the bridge deck, exposing steel rebar that can puncture tyres.', 'in_progress', 94, 7, 0.96, false, 12.998, 77.613, 'Cunningham Rd Bridge', 140],
].map(build)

const weekLabel = (weeksAgo) =>
  new Date(Date.now() - weeksAgo * 7 * 86400e3).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const REPORTED = [42, 55, 48, 63, 71, 66, 84, 92]
const RESOLVED = [31, 40, 39, 51, 58, 57, 69, 77]

export const SAMPLE_TREND = REPORTED.map((reports, i) => ({
  week: weekLabel(REPORTED.length - 1 - i),
  reports,
  resolved: RESOLVED[i],
}))

export const SAMPLE_IMPACT = {
  reports: 12480,
  resolved: 9326,
  avgResponseHours: 38,
  duplicatesMerged: 2114,
}

export const SAMPLE_CITIZEN = { id: 'u-demo', name: 'Priya Nair' }
