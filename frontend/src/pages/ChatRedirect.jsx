import { Navigate, useParams } from 'react-router-dom';

/** Legacy notification links (/chat/:senderId) -> the new messages inbox. */
export default function ChatRedirect() {
  const { senderId } = useParams();
  const target = senderId ? `/dashboard/messages?sender=${encodeURIComponent(senderId)}` : '/dashboard/messages';
  return <Navigate to={target} replace />;
}
