
export function useStaffManagementData(ctx: any): any {
  const {
    staff,
    deptFilter,
  } = ctx;
  const filteredStaff = deptFilter === 'All' ? staff : staff.filter(s => s.department === deptFilter);

  return {
    filteredStaff,
  };
}
