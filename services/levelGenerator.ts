import { Meeting } from '../types';
import { CANVAS_WIDTH, CANVAS_HEIGHT, CALENDAR_COLORS, MEETING_TITLES } from '../constants';

const COLUMN_PADDING = 10;
const ROW_PADDING = 10;
const TOP_OFFSET = 60;

export const generateLevel = (level: number, customTitles: string[] = []): Meeting[] => {
  const meetings: Meeting[] = [];
  
  // Use custom titles if available, otherwise default
  const titlePool = customTitles.length > 0 ? customTitles : MEETING_TITLES;
  let titleIndex = 0;
  
  // Difficulty scaling
  // Level 1: 3 Cols, tall blocks (easy)
  // Level 2: 4 Cols, medium blocks
  // Level 3+: 5-6 Cols, very short blocks (hard)
  
  const cols = Math.min(3 + Math.floor((level - 1) / 2), 6);
  const colWidth = (CANVAS_WIDTH - (cols + 1) * COLUMN_PADDING) / cols;
  
  // Rows depend on meeting duration (height). Higher level = shorter height = more rows.
  const baseHeight = Math.max(80 - (level * 10), 25); 
  const heightVariance = 15;
  
  // Define time slots (mock logic)
  let currentTime = 9; // 9 AM start
  
  for (let c = 0; c < cols; c++) {
    let currentY = TOP_OFFSET;
    let timeSlot = currentTime;
    
    // Fill column with meetings until we reach roughly half the screen height
    while (currentY < CANVAS_HEIGHT * 0.55) {
      // Randomize height slightly for variety, but stick to the level trend
      const meetingHeight = Math.max(20, baseHeight + (Math.random() * heightVariance - heightVariance/2));
      
      // Determine color and title
      const colorKeys = Object.keys(CALENDAR_COLORS);
      const randomColorKey = colorKeys[Math.floor(Math.random() * colorKeys.length)] as keyof typeof CALENDAR_COLORS;
      
      // Select title sequentially or randomly from pool
      const title = titlePool[titleIndex % titlePool.length];
      titleIndex++;

      // Format time
      const startMin = Math.floor((timeSlot % 1) * 60);
      const startHour = Math.floor(timeSlot);
      const durationHours = meetingHeight / 60; // Approximate visual height to time
      const endTotal = timeSlot + durationHours;
      const endHour = Math.floor(endTotal);
      const endMin = Math.floor((endTotal % 1) * 60);
      
      const timeString = `${startHour}:${startMin.toString().padStart(2, '0')} - ${endHour}:${endMin.toString().padStart(2, '0')}`;

      // Skip some slots to create gaps (coffee breaks)
      if (Math.random() > 0.9 - (level * 0.05)) {
        currentY += meetingHeight + ROW_PADDING;
        timeSlot += durationHours;
        continue;
      }

      meetings.push({
        id: `meeting-${c}-${currentY}`,
        x: COLUMN_PADDING + (c * (colWidth + COLUMN_PADDING)),
        y: currentY,
        width: colWidth,
        height: meetingHeight,
        color: CALENDAR_COLORS[randomColorKey],
        title: level > 3 && meetingHeight < 30 ? "..." : title, // Hide text on tiny blocks
        time: level > 4 ? "" : timeString,
        active: true,
        type: 'sync'
      });

      currentY += meetingHeight + ROW_PADDING;
      timeSlot += durationHours;
    }
  }

  return meetings;
};