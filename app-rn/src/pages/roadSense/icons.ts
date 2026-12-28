// Shared: the RoadSense page's icons, as road-sense.html draws them.

const CAR =
  '<rect x="8.5" y="2" width="7" height="13" rx="2.5"/><path d="M10.2 6.2q1.8-1.2 3.6 0M10.2 11.3q1.8 1 3.6 0"/>';
const SIDE_VIEW =
  '<path d="M7 8 1.5 11v9.5L7 14.5z" fill="currentColor" fill-opacity=".5" stroke="none"/>';
const REAR_VIEW =
  '<path d="M9.8 16.5h4.4l3.6 6H6.2z" fill="currentColor" fill-opacity=".5" stroke="none"/>';
export const VIEWS = {
  both: CAR + SIDE_VIEW + REAR_VIEW,
  side: CAR + SIDE_VIEW,
  rear: CAR + REAR_VIEW,
};
