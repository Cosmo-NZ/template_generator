// Registry of widget types that templates can use. Adding a widget = writing a function with
// the signature (env, page, el, frame) => {bottom?} and listing it here.

import { rect, line, text, heading } from './basic.js';
import { monthTabs, navButtons, weekStrip, pageToggle, notesTabs, monthButtons } from './navigation.js';
import { taskList, schedule, ruledLines, monthCalendar } from './content.js';
import { grid } from './grid.js';
import { holidayLabel } from './holidays.js';

export const WIDGETS = {
  rect, line, text, heading,
  monthTabs, navButtons, weekStrip, pageToggle, notesTabs, monthButtons,
  taskList, schedule, ruledLines, monthCalendar,
  grid, holidayLabel
};
