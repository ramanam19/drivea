import { Search, ArrowUpAZ, ArrowDownZA, Menu } from 'lucide-react'

export default function Header({
  search,
  setSearch,
  sortBy,
  setSortBy,
  sortOrder,
  setSortOrder,
  onMenuClick,
}) {
  return (
    <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
      {/* Hamburger button, only visible on small screens */}
      <button
        onClick={onMenuClick}
        aria-label="Open menu"
        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
      >
        <Menu size={20} />
      </button>

      {/* Search */}
      <div className="relative flex-1">
        <Search
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search files and folders"
          className="w-full rounded-lg bg-slate-100 py-2 pl-10 pr-3 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-blue-200"
        />
      </div>

      {/* Sort */}
      <select
        value={sortBy}
        onChange={(e) => setSortBy(e.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
      >
        <option value="name">Name</option>
        <option value="date">Date</option>
        <option value="size">Size</option>
      </select>

      <button
        onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
        aria-label="Toggle sort order"
        title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
        className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-100"
      >
        {sortOrder === 'asc' ? <ArrowUpAZ size={18} /> : <ArrowDownZA size={18} />}
      </button>
    </header>
  )
}