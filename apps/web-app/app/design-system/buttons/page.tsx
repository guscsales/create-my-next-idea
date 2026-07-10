import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A04Buttons } from '../_sections/a04-buttons';

export default function DesignSystemButtonsPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A04Buttons />
      </main>
    </div>
  );
}
