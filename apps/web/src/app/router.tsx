import { createBrowserRouter } from 'react-router-dom';
import { Layout } from './Layout';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { GuestListPage } from '../features/guests/GuestListPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'guests', element: <GuestListPage /> },
    ],
  },
]);
