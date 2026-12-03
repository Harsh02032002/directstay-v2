import { createContext, useContext } from 'react';
export const DailyReportContext = createContext<any>(null);
export const useDailyReport = () => useContext(DailyReportContext);
