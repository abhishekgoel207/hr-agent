import type { Metadata } from "next";
import { Suspense } from "react";
import { EmployeeList } from "@/components/employee-list";
import { EmptyMessage } from "@/components/empty-message";
import { PageTitle } from "@/components/page-title";

export const metadata: Metadata = {
  title: "Employees · HR Agent",
};

export default function EmployeesPage() {
  return (
    <>
      <PageTitle title="Employees" />
      <Suspense fallback={<EmptyMessage>Loading employees…</EmptyMessage>}>
        <EmployeeList />
      </Suspense>
    </>
  );
}
