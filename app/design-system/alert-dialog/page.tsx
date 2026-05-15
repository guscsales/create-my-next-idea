import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A19AlertDialog } from '../_sections/a19-alert-dialog';

export default function AlertDialogPage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A19AlertDialog />
      </main>
    </div>
  );
}
