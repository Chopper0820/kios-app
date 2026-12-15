import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import KioskApp from './kiosk/KioskApp';
import DisplayApp from './kiosk/DisplayApp';
import AdminApp from './admin/AdminApp';

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/kiosk/:code" element={<KioskApp />} />
                <Route path="/display/:code" element={<DisplayApp />} />
                <Route path="/admin/*" element={<AdminApp />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

// Reuse the root across Vite hot reloads instead of mounting twice.
const container = document.getElementById('root');
container.__root ??= createRoot(container);
container.__root.render(<App />);
