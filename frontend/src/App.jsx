import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';

import { useTheme } from './context/ThemeContext.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import ProtectedRoute, { GuestOnly } from './components/auth/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';

// Route-level code splitting: only the home page ships in the first bundle.
const ListingDetail = lazy(() => import('./pages/ListingDetail.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'));
const AuthCallback = lazy(() => import('./pages/AuthCallback.jsx'));
const PostListing = lazy(() => import('./pages/PostListing.jsx'));
const EditListing = lazy(() => import('./pages/EditListing.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const ChatRedirect = lazy(() => import('./pages/ChatRedirect.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

const DashboardLayout = lazy(() => import('./pages/dashboard/DashboardLayout.jsx'));
const Overview = lazy(() => import('./pages/dashboard/Overview.jsx'));
const MyListings = lazy(() => import('./pages/dashboard/MyListings.jsx'));
const Bookings = lazy(() => import('./pages/dashboard/Bookings.jsx'));
const Messages = lazy(() => import('./pages/dashboard/Messages.jsx'));
const Saved = lazy(() => import('./pages/dashboard/Saved.jsx'));
const Admin = lazy(() => import('./pages/dashboard/Admin.jsx'));

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster richColors closeButton position="top-center" theme={theme} />;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Home />} />
          <Route path="listing/:id" element={<ListingDetail />} />

          <Route
            path="login"
            element={
              <GuestOnly>
                <Login />
              </GuestOnly>
            }
          />
          <Route
            path="register"
            element={
              <GuestOnly>
                <Register />
              </GuestOnly>
            }
          />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="auth/callback" element={<AuthCallback />} />

          <Route element={<ProtectedRoute />}>
            <Route path="post" element={<PostListing />} />
            <Route path="listing/:id/edit" element={<EditListing />} />
            <Route path="profile" element={<Profile />} />
            <Route path="chat/:senderId" element={<ChatRedirect />} />

            <Route path="dashboard" element={<DashboardLayout />}>
              <Route index element={<Overview />} />
              <Route path="listings" element={<MyListings />} />
              <Route path="bookings" element={<Bookings />} />
              <Route path="messages" element={<Messages />} />
              <Route path="saved" element={<Saved />} />
              <Route
                path="admin"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <Admin />
                  </ProtectedRoute>
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <ThemedToaster />
    </>
  );
}
