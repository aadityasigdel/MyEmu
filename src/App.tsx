import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store';
import { Sidebar } from './components/Sidebar';
import { EmulatorView } from './components/EmulatorView';
import { RomLoaderView } from './components/RomLoaderView';
import { PatcherView } from './components/PatcherView';
import { SaveManagerView } from './components/SaveManagerView';
import { ReferenceView } from './components/ReferenceView';

export default function App() {
  const { activeTab } = useAppStore();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-obsidian">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {activeTab === 'emulator' && <EmulatorView />}
        {activeTab === 'rom-loader' && <RomLoaderView />}
        {activeTab === 'patcher' && <PatcherView />}
        {activeTab === 'save-manager' && <SaveManagerView />}
        {activeTab === 'reference' && <ReferenceView />}
      </main>
    </div>
  );
}
