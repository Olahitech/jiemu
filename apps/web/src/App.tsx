import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TooltipLayer } from '@/components/ui/TooltipLayer';
import { EditorPage } from '@/features/editor/EditorPage';
import { HomePage } from '@/features/home/HomePage';
import { PresenterPage } from '@/features/presenter/PresenterPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/editor/:projectId" element={<EditorPage />} />
        <Route path="/present/:projectId" element={<PresenterPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <TooltipLayer />
    </BrowserRouter>
  );
}
