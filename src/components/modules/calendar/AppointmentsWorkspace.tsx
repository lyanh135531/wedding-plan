'use client';

import * as React from 'react';
import { LiveCalendarView } from './LiveCalendarView';

export function AppointmentsWorkspace({ onChanged: _onChanged }: { onChanged?: () => void }) {
  return <LiveCalendarView />;
}
