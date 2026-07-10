import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A17Dialog } from '../_sections/a17-dialog';

export default function DialogPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A17Dialog />
      </main>
    </div>
  );
}
