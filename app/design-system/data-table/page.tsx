import {
  DesignSystemMobileBar,
  DesignSystemSidebar
} from '../_components/sidebar';
import { A22DataTable } from '../_sections/a22-data-table';

export default function DesignSystemDataTablePage() {
  return (
    <div className="min-h-screen">
      <DesignSystemSidebar />
      <DesignSystemMobileBar />
      <main className="lg:ml-68">
        <A22DataTable />
      </main>
    </div>
  );
}
