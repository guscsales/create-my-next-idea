import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A09Dropdown } from '../_sections/a09-dropdown';

export default function DropdownPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A09Dropdown />
      </main>
    </div>
  );
}
