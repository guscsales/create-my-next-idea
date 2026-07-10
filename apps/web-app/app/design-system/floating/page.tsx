import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A12Floating } from '../_sections/a12-floating';

export default function DesignSystemFloatingPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A12Floating />
      </main>
    </div>
  );
}
