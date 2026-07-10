import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A18Sheet } from '../_sections/a18-sheet';

export default function SheetPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A18Sheet />
      </main>
    </div>
  );
}
