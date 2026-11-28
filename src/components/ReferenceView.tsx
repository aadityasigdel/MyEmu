import { useState, useMemo } from 'react';
import { BookOpen, Search, Filter, Gamepad2, FileText, Wrench, Archive } from 'lucide-react';
import { useAppStore } from '../store';
import { HARDWARE_PROFILES, POKEMON_GAMES, FORMAT_INFO } from '../data';
import type { HardwareProfile } from '../types';

type ViewMode = 'games' | 'formats';

export function ReferenceView() {
  const { activeHardware } = useAppStore();
  const hw = HARDWARE_PROFILES.find((h) => h.id === activeHardware)!;

  const [view, setView] = useState<ViewMode>('games');
  const [search, setSearch] = useState('');
  const [filterHw, setFilterHw] = useState<HardwareProfile | 'all'>('all');
  const [filterGen, setFilterGen] = useState<number | 'all'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  // Filtered games
  const filteredGames = useMemo(() => {
    return POKEMON_GAMES.filter((g) => {
      if (filterHw !== 'all' && g.hardware !== filterHw) return false;
      if (filterGen !== 'all' && g.generation !== filterGen) return false;
      if (search) {
        const q = search.toLowerCase();
        return g.title.toLowerCase().includes(q) || g.format.toLowerCase().includes(q) || g.hardware.includes(q);
      }
      return true;
    });
  }, [filterHw, filterGen, search]);

  // Filtered formats
  const filteredFormats = useMemo(() => {
    return FORMAT_INFO.filter((f) => {
      if (filterCategory !== 'all' && f.category !== filterCategory) return false;
      if (filterHw !== 'all' && !f.hardware.includes(filterHw as HardwareProfile)) return false;
      if (search) {
        const q = search.toLowerCase();
        return f.extension.toLowerCase().includes(q) || f.description.toLowerCase().includes(q);
      }
      return true;
    });
  }, [filterHw, filterCategory, search]);

  const generations = [...new Set(POKEMON_GAMES.map((g) => g.generation))].sort();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-1 tracking-tight">
        <BookOpen className="w-5 h-5" style={{ color: hw.color }} />
        Pokémon ROM & Format Reference
      </h2>
      <p className="text-xs text-slate-muted mb-6">
        Comprehensive reference for every Pokémon ROM format, save type, patch format, and archive
      </p>

      {/* View toggle & search */}
      <div className="flex items-center gap-4 mb-5 flex-wrap">
        <div className="flex rounded-lg bg-slate-dark border border-slate-border overflow-hidden">
          <button
            onClick={() => setView('games')}
            className={`px-4 py-2 text-xs font-medium flex items-center gap-1.5 transition-colors ${
              view === 'games' ? 'bg-slate-mid text-white' : 'text-slate-muted hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            Games
          </button>
          <button
            onClick={() => setView('formats')}
            className={`px-4 py-2 text-xs font-medium flex items-center gap-1.5 transition-colors ${
              view === 'formats' ? 'bg-slate-mid text-white' : 'text-slate-muted hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Formats
          </button>
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-dark border border-slate-border text-sm text-white placeholder:text-slate-muted/50 focus:outline-none focus:border-gba-indigo/50"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-muted" />
          <select
            value={filterHw}
            onChange={(e) => setFilterHw(e.target.value as HardwareProfile | 'all')}
            className="px-2 py-1.5 rounded bg-slate-dark border border-slate-border text-xs text-white focus:outline-none"
          >
            <option value="all">All Hardware</option>
            {HARDWARE_PROFILES.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>

          {view === 'games' && (
            <select
              value={filterGen}
              onChange={(e) => setFilterGen(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="px-2 py-1.5 rounded bg-slate-dark border border-slate-border text-xs text-white focus:outline-none"
            >
              <option value="all">All Gens</option>
              {generations.map((g) => (
                <option key={g} value={g}>Gen {g}</option>
              ))}
            </select>
          )}

          {view === 'formats' && (
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-2 py-1.5 rounded bg-slate-dark border border-slate-border text-xs text-white focus:outline-none"
            >
              <option value="all">All Types</option>
              <option value="rom">ROMs</option>
              <option value="save">Saves</option>
              <option value="patch">Patches</option>
              <option value="archive">Archives</option>
            </select>
          )}
        </div>
      </div>

      {/* Games view */}
      {view === 'games' && (
        <div>
          <div className="text-xs text-slate-muted font-mono mb-3">
            {filteredGames.length} game{filteredGames.length !== 1 ? 's' : ''} found
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-dark text-left">
                  <th className="px-4 py-3 text-xs font-mono text-slate-muted font-semibold">Title</th>
                  <th className="px-4 py-3 text-xs font-mono text-slate-muted font-semibold">Gen</th>
                  <th className="px-4 py-3 text-xs font-mono text-slate-muted font-semibold">Hardware</th>
                  <th className="px-4 py-3 text-xs font-mono text-slate-muted font-semibold">Format</th>
                  <th className="px-4 py-3 text-xs font-mono text-slate-muted font-semibold">Year</th>
                  <th className="px-4 py-3 text-xs font-mono text-slate-muted font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody>
                {filteredGames.map((g, i) => {
                  const ghw = HARDWARE_PROFILES.find((h) => h.id === g.hardware)!;
                  return (
                    <tr key={i} className="border-t border-slate-border/50 hover:bg-slate-dark/50">
                      <td className="px-4 py-2.5 text-white font-medium">{g.title}</td>
                      <td className="px-4 py-2.5">
                        <span className="px-1.5 py-0.5 rounded bg-slate-mid text-xs font-mono text-slate-muted">
                          {g.generation}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold"
                          style={{ backgroundColor: ghw.color + '22', color: ghw.color }}>
                          {ghw.name}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-muted">{g.format}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-muted">{g.year}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-muted/70 max-w-xs truncate">{g.notes || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Formats view */}
      {view === 'formats' && (
        <div>
          <div className="text-xs text-slate-muted font-mono mb-3">
            {filteredFormats.length} format{filteredFormats.length !== 1 ? 's' : ''} found
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredFormats.map((f, i) => {
              const catIcons: Record<string, typeof FileText> = {
                rom: Gamepad2, save: FileText, patch: Wrench, archive: Archive,
              };
              const catColors: Record<string, string> = {
                rom: 'text-emerald-400 bg-emerald-900/20',
                save: 'text-blue-400 bg-blue-900/20',
                patch: 'text-violet-400 bg-violet-900/20',
                archive: 'text-amber-400 bg-amber-900/20',
              };
              const CatIcon = catIcons[f.category] || FileText;

              return (
                <div key={i} className="p-3 rounded-xl bg-slate-dark border border-slate-border hover:border-slate-muted transition-colors">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${catColors[f.category]}`}>
                      <CatIcon className="w-3.5 h-3.5" />
                    </span>
                    <span className="font-mono text-sm font-bold text-white">{f.extension}</span>
                    <span className="ml-auto text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-mid text-slate-muted uppercase">
                      {f.category}
                    </span>
                  </div>
                  <p className="text-xs text-white font-medium mb-1">{f.description}</p>
                  <p className="text-[10px] text-slate-muted leading-relaxed">{f.notes}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {f.hardware.map((hid) => {
                      const fhw = HARDWARE_PROFILES.find((h) => h.id === hid)!;
                      return (
                        <span key={hid} className="text-[9px] font-mono px-1.5 py-0.5 rounded"
                          style={{ backgroundColor: fhw.color + '15', color: fhw.color }}>
                          {fhw.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
