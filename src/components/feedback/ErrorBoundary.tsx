import React from 'react';

interface ErrorBoundaryProps {
  // props
}

export const ErrorBoundary: React.FC<ErrorBoundaryProps> = () => {
  return (
    <div classErrorBoundary='LOWERErrorBoundary'>
      {/* ErrorBoundary component */}
    </div>
  );
};
