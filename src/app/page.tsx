import { PrescriptionReferenceTable } from "@/components/PrescriptionReferenceTable";
import styles from "./page.module.css";

/**
 * Sample host page — mimics a narrow detail-panel width in C4C v2.
 * TODO: When embedded, this page may be replaced by a shell-only export;
 * the reusable piece is PrescriptionReferenceTable.
 */
export default function HomePage() {
  return (
    <main className={styles.main}>
      <div className={styles.panel}>
        {/* Pass salesOrderItemId from C4C item context. Default UUID matches sample CAP/mock row. */}
        <PrescriptionReferenceTable />
        {/* <PrescriptionReferenceTable useMock salesOrderItemId="a1b2c3d4-e5f6-7890-abcd-ef1234567890" /> */}
      </div>
    </main>
  );
}
