import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from './_components/sidebar';
import { A01Cover } from './_sections/a01-cover';
import { A02Color } from './_sections/a02-color';
import { A03Type } from './_sections/a03-type';
import { A09Dropdown } from './_sections/a09-dropdown';

export default function DesignSystemPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A01Cover />
        <A02Color />
        <A03Type />
        <A09Dropdown />
      </main>
    </div>
  );
}
