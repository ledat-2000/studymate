import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/useAuthStore';
import { SkeletonBox } from './Skeleton';

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: ReactNode;
  requireAdmin?: boolean;
}) {
  const { user, initialized } = useAuthStore();

  if (!initialized) {
    return (
      <div className="mx-auto max-w-4xl p-6 space-y-4">
        <SkeletonBox className="h-10 w-48" />
        <SkeletonBox className="h-40 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
