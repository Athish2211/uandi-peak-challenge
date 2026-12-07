import { NavLink } from 'react-router-dom';
import { Award, Mountain } from 'lucide-react';

export default function NavBar() {
  return (
    <nav className="top-nav" aria-label="Primary navigation">
      <div className="nav-brand">
        <span className="nav-brand-dot" aria-hidden="true" />
        <span className="pixel-tag">U&amp;I · AMR</span>
      </div>
      <div className="nav-links">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `nav-tab ${isActive ? 'nav-tab-active' : ''}`}
        >
          <Mountain size={15} aria-hidden="true" />
          <span>Peak Challenge</span>
        </NavLink>
        <NavLink
          to="/rewards"
          className={({ isActive }) => `nav-tab ${isActive ? 'nav-tab-active' : ''}`}
        >
          <Award size={15} aria-hidden="true" />
          <span>Center Rewards</span>
        </NavLink>
      </div>
    </nav>
  );
}
