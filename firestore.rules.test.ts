/**
 * Security Rules Specification & Verification Cases for rTm Car Rental ERP.
 * Covers allow/deny matrix for Visitor, Staff, Owner, and System Developer personas.
 */
export const SECURITY_TEST_CASES = [
  {
    name: 'Public visitor can get config/public without auth',
    actor: 'unauthenticated',
    operation: 'get',
    path: '/offices/office_1/config/public',
    expected: 'ALLOW',
  },
  {
    name: 'Public visitor cannot read config/private',
    actor: 'unauthenticated',
    operation: 'get',
    path: '/offices/office_1/config/private',
    expected: 'DENY',
  },
  {
    name: 'Public visitor cannot list non-available public_vehicles',
    actor: 'unauthenticated',
    operation: 'list',
    path: '/offices/office_1/public_vehicles',
    expected: 'DENY',
  },
  {
    name: 'Public visitor cannot read private office_media',
    actor: 'unauthenticated',
    operation: 'get',
    path: '/offices/office_1/office_media/private_doc_1',
    expected: 'DENY',
  },
  {
    name: 'Staff cannot modify adminPasswordHash or licenseActive',
    actor: 'staff_uid',
    operation: 'update',
    path: '/offices/office_1/config/private',
    expected: 'DENY',
  },
  {
    name: 'Staff cannot create or delete employees or hr_entries',
    actor: 'staff_uid',
    operation: 'create',
    path: '/offices/office_1/employees/emp_1',
    expected: 'DENY',
  },
  {
    name: 'Nobody can mutate or delete audit_logs',
    actor: 'owner_uid',
    operation: 'update',
    path: '/offices/office_1/audit_logs/log_1',
    expected: 'DENY',
  },
  {
    name: 'System developer can update only license fields on config/private',
    actor: 'developer_uid',
    operation: 'update',
    path: '/offices/office_1/config/private',
    expected: 'ALLOW',
  },
  {
    name: 'Owner cannot inject unknown shadow field in Vehicle',
    actor: 'owner_uid',
    operation: 'create',
    path: '/offices/office_1/vehicles/veh_1',
    expected: 'DENY',
  },
] as const;
