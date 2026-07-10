import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A21Toaster } from '../_sections/a21-toaster';

export default function DesignSystemToasterPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A21Toaster />
      </main>
    </div>
  );
}
