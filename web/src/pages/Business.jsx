import { useMemo } from 'react';
import ResourcePage from '../components/ResourcePage';
import LineDocPage, { useOptions } from '../components/LineDocPage';
import { Badge } from '../components/UI';
import { date, money } from '../lib/format';

const STATUS_BADGE = (value) => <Badge>{value}</Badge>;

export function Customers() {
  return (
    <ResourcePage
      title="Customers"
      subtitle="Every person or company that buys from you. Used by sales, invoices and quotations."
      endpoint="/business/customers"
      createLabel="New customer"
      searchPlaceholder="Search by name, email or phone"
      emptyIcon="users"
      emptyTitle="No customers yet"
      emptyText="Add your first customer to start quoting, invoicing and recording sales."
      columns={[
        { key: 'name', label: 'Name', render: (r) => <strong>{r.name}</strong> },
        { key: 'email', label: 'Email', render: (r) => r.email || <span className="muted">—</span> },
        { key: 'phone', label: 'Phone', render: (r) => r.phone || <span className="muted">—</span> },
        { key: 'created_at', label: 'Added', render: (r) => <span className="muted">{date(r.created_at)}</span> },
      ]}
      fields={[
        { name: 'name', label: 'Customer name', required: true, placeholder: 'e.g. Tariro Moyo' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'phone', label: 'Phone' },
        { name: 'address', label: 'Address', full: true },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
    />
  );
}

export function Products() {
  return (
    <ResourcePage
      title="Products & services"
      subtitle="Stock, prices and service items. Selling a product reduces its stock automatically."
      endpoint="/business/products"
      createLabel="New item"
      searchPlaceholder="Search by name, SKU or category"
      emptyIcon="box"
      emptyTitle="No products yet"
      emptyText="Add the products you sell or the services you offer."
      filters={[{ name: 'kind', label: 'Type', options: [{ value: 'product', label: 'Products' }, { value: 'service', label: 'Services' }] }]}
      columns={[
        { key: 'name', label: 'Item', render: (r) => <strong>{r.name}</strong> },
        { key: 'sku', label: 'SKU', render: (r) => r.sku || <span className="muted">—</span> },
        { key: 'kind', label: 'Type', render: (r) => <Badge>{r.kind}</Badge> },
        { key: 'price', label: 'Price', align: 'right', render: (r) => money(r.price) },
        {
          key: 'stock_qty',
          label: 'Stock',
          align: 'right',
          render: (r) => (r.kind === 'service' ? <span className="muted">service</span> : (
            <span className={Number(r.stock_qty) <= Number(r.reorder_level) ? 'badge amber' : ''}>{Number(r.stock_qty)}</span>
          )),
        },
      ]}
      fields={[
        { name: 'name', label: 'Name', required: true },
        { name: 'kind', label: 'Type', type: 'select', default: 'product', options: [{ value: 'product', label: 'Product' }, { value: 'service', label: 'Service' }] },
        { name: 'sku', label: 'SKU / code' },
        { name: 'category', label: 'Category' },
        { name: 'price', label: 'Selling price', type: 'number', step: '0.01', min: 0 },
        { name: 'cost', label: 'Cost price', type: 'number', step: '0.01', min: 0 },
        { name: 'stock_qty', label: 'Stock quantity', type: 'number', step: '0.01', min: 0 },
        { name: 'reorder_level', label: 'Reorder level', type: 'number', step: '0.01', min: 0, hint: 'Warn when stock falls to this level.' },
        { name: 'description', label: 'Description', type: 'textarea' },
      ]}
    />
  );
}

export function Suppliers() {
  return (
    <ResourcePage
      title="Suppliers"
      subtitle="Who you buy from, and how to reach them."
      endpoint="/business/suppliers"
      createLabel="New supplier"
      searchPlaceholder="Search suppliers"
      emptyIcon="truck"
      emptyTitle="No suppliers yet"
      columns={[
        { key: 'name', label: 'Supplier', render: (r) => <strong>{r.name}</strong> },
        { key: 'email', label: 'Email', render: (r) => r.email || '—' },
        { key: 'phone', label: 'Phone', render: (r) => r.phone || '—' },
      ]}
      fields={[
        { name: 'name', label: 'Supplier name', required: true },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'phone', label: 'Phone' },
        { name: 'address', label: 'Address', full: true },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
    />
  );
}

export function Expenses() {
  return (
    <ResourcePage
      title="Expenses"
      subtitle="Every cost you record here feeds the profit and cash-flow reports."
      endpoint="/business/expenses"
      createLabel="Record expense"
      searchPlaceholder="Search expenses"
      emptyIcon="wallet"
      emptyTitle="No expenses recorded"
      emptyText="Record rent, fuel, stock purchases and other costs to see real profit."
      columns={[
        { key: 'expense_date', label: 'Date', render: (r) => date(r.expense_date) },
        { key: 'description', label: 'Description', render: (r) => r.description || <span className="muted">—</span> },
        { key: 'category', label: 'Category', render: (r) => r.category || <span className="muted">Uncategorised</span> },
        { key: 'amount', label: 'Amount', align: 'right', render: (r) => money(r.amount) },
      ]}
      fields={[
        { name: 'description', label: 'What was it for?', required: true, full: true },
        { name: 'amount', label: 'Amount', type: 'number', step: '0.01', min: 0, required: true },
        { name: 'expense_date', label: 'Date', type: 'date' },
        { name: 'category', label: 'Category', placeholder: 'e.g. Rent, Fuel, Stock' },
      ]}
    />
  );
}

export function Employees() {
  return (
    <ResourcePage
      title="Employees"
      subtitle="Your team records. Payroll entries reference these people."
      endpoint="/business/employees"
      createLabel="Add employee"
      searchPlaceholder="Search employees"
      emptyIcon="briefcase"
      emptyTitle="No employees yet"
      columns={[
        { key: 'full_name', label: 'Name', render: (r) => <strong>{r.full_name}</strong> },
        { key: 'role_title', label: 'Role', render: (r) => r.role_title || '—' },
        { key: 'phone', label: 'Phone', render: (r) => r.phone || '—' },
        { key: 'salary', label: 'Salary', align: 'right', render: (r) => money(r.salary) },
        { key: 'status', label: 'Status', render: (r) => STATUS_BADGE(r.status) },
      ]}
      filters={[{ name: 'status', label: 'Status', options: [{ value: 'active', label: 'Active' }, { value: 'on_leave', label: 'On leave' }, { value: 'ended', label: 'Ended' }] }]}
      fields={[
        { name: 'full_name', label: 'Full name', required: true },
        { name: 'role_title', label: 'Job title' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'phone', label: 'Phone' },
        { name: 'salary', label: 'Salary', type: 'number', step: '0.01', min: 0 },
        { name: 'hired_on', label: 'Hired on', type: 'date' },
        { name: 'status', label: 'Status', type: 'select', default: 'active', options: [{ value: 'active', label: 'Active' }, { value: 'on_leave', label: 'On leave' }, { value: 'ended', label: 'Ended' }] },
      ]}
    />
  );
}

export function Payroll() {
  const employees = useOptions('/business/employees', 'full_name');
  const fields = useMemo(() => [
    { name: 'employee_id', label: 'Employee', type: 'select', required: true, options: employees },
    { name: 'period', label: 'Period', required: true, placeholder: 'e.g. 2026-03' },
    { name: 'gross', label: 'Gross', type: 'number', step: '0.01', min: 0 },
    { name: 'deductions', label: 'Deductions', type: 'number', step: '0.01', min: 0 },
    { name: 'net', label: 'Net pay', type: 'number', step: '0.01', min: 0 },
    { name: 'status', label: 'Status', type: 'select', default: 'pending', options: [{ value: 'pending', label: 'Pending' }, { value: 'paid', label: 'Paid' }] },
    { name: 'paid_on', label: 'Paid on', type: 'date' },
  ], [employees]);

  return (
    <ResourcePage
      title="Payroll"
      subtitle="Payroll records are bookkeeping entries — ICEBACK does not move money."
      endpoint="/business/payroll"
      createLabel="Add payroll record"
      emptyIcon="wallet"
      emptyTitle="No payroll records"
      columns={[
        { key: 'period', label: 'Period' },
        { key: 'employee_id', label: 'Employee', render: (r) => employees.find((e) => Number(e.value) === Number(r.employee_id))?.label || `#${r.employee_id}` },
        { key: 'gross', label: 'Gross', align: 'right', render: (r) => money(r.gross) },
        { key: 'net', label: 'Net', align: 'right', render: (r) => money(r.net) },
        { key: 'status', label: 'Status', render: (r) => STATUS_BADGE(r.status) },
      ]}
      fields={fields}
    />
  );
}

export function Projects() {
  return (
    <ResourcePage
      title="Projects"
      subtitle="Track work with budgets and due dates. Tasks can be linked to a project."
      endpoint="/business/projects"
      createLabel="New project"
      searchPlaceholder="Search projects"
      emptyIcon="layers"
      emptyTitle="No projects yet"
      columns={[
        { key: 'name', label: 'Project', render: (r) => <strong>{r.name}</strong> },
        { key: 'status', label: 'Status', render: (r) => STATUS_BADGE(r.status) },
        { key: 'due_date', label: 'Due', render: (r) => (r.due_date ? date(r.due_date) : '—') },
        { key: 'budget', label: 'Budget', align: 'right', render: (r) => money(r.budget) },
      ]}
      filters={[{ name: 'status', label: 'Status', options: ['planned', 'active', 'on_hold', 'completed', 'cancelled'].map((v) => ({ value: v, label: v.replace('_', ' ') })) }]}
      fields={[
        { name: 'name', label: 'Project name', required: true },
        { name: 'status', label: 'Status', type: 'select', default: 'active', options: ['planned', 'active', 'on_hold', 'completed', 'cancelled'].map((v) => ({ value: v, label: v.replace('_', ' ') })) },
        { name: 'start_date', label: 'Start date', type: 'date' },
        { name: 'due_date', label: 'Due date', type: 'date' },
        { name: 'budget', label: 'Budget', type: 'number', step: '0.01', min: 0 },
        { name: 'description', label: 'Description', type: 'textarea' },
      ]}
    />
  );
}

export function Tasks() {
  const projects = useOptions('/business/projects', 'name');
  const members = useOptions('/business/members', 'full_name');
  const fields = useMemo(() => [
    { name: 'title', label: 'Task', required: true, full: true },
    { name: 'project_id', label: 'Project', type: 'select', options: projects },
    { name: 'status', label: 'Status', type: 'select', default: 'todo', options: [{ value: 'todo', label: 'To do' }, { value: 'in_progress', label: 'In progress' }, { value: 'done', label: 'Done' }] },
    { name: 'priority', label: 'Priority', type: 'select', default: 'normal', options: [{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }] },
    { name: 'due_date', label: 'Due date', type: 'date' },
    { name: 'assignee_id', label: 'Assignee', type: 'select', options: members },
  ], [projects, members]);

  return (
    <ResourcePage
      title="Tasks"
      subtitle="Small pieces of work, optionally linked to a project."
      endpoint="/business/tasks"
      createLabel="New task"
      emptyIcon="clipboard"
      emptyTitle="No tasks yet"
      columns={[
        { key: 'title', label: 'Task', render: (r) => <strong>{r.title}</strong> },
        { key: 'project_id', label: 'Project', render: (r) => projects.find((p) => Number(p.value) === Number(r.project_id))?.label || <span className="muted">—</span> },
        { key: 'status', label: 'Status', render: (r) => STATUS_BADGE(r.status) },
        { key: 'priority', label: 'Priority', render: (r) => STATUS_BADGE(r.priority) },
        { key: 'due_date', label: 'Due', render: (r) => (r.due_date ? date(r.due_date) : '—') },
      ]}
      filters={[{ name: 'status', label: 'Status', options: [{ value: 'todo', label: 'To do' }, { value: 'in_progress', label: 'In progress' }, { value: 'done', label: 'Done' }] }]}
      fields={fields}
    />
  );
}

export function Appointments() {
  const customers = useOptions('/business/customers');
  const fields = useMemo(() => [
    { name: 'title', label: 'What is the appointment for?', required: true, full: true },
    { name: 'customer_id', label: 'Customer', type: 'select', options: customers },
    { name: 'status', label: 'Status', type: 'select', default: 'scheduled', options: ['scheduled', 'completed', 'cancelled', 'no_show'].map((v) => ({ value: v, label: v.replace('_', ' ') })) },
    { name: 'starts_at', label: 'Starts', type: 'datetime', required: true },
    { name: 'ends_at', label: 'Ends', type: 'datetime' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ], [customers]);

  return (
    <ResourcePage
      title="Appointments & bookings"
      subtitle="Bookings for services, tables, consultations or meetings."
      endpoint="/business/appointments"
      createLabel="New appointment"
      emptyIcon="calendar"
      emptyTitle="No appointments yet"
      columns={[
        { key: 'title', label: 'Appointment', render: (r) => <strong>{r.title}</strong> },
        { key: 'customer_id', label: 'Customer', render: (r) => customers.find((c) => Number(c.value) === Number(r.customer_id))?.label || <span className="muted">—</span> },
        { key: 'starts_at', label: 'When', render: (r) => new Date(r.starts_at).toLocaleString() },
        { key: 'status', label: 'Status', render: (r) => STATUS_BADGE(r.status) },
      ]}
      fields={fields}
    />
  );
}

export function Deliveries() {
  const customers = useOptions('/business/customers');
  const fields = useMemo(() => [
    { name: 'reference', label: 'Reference', placeholder: 'e.g. DEL-1042' },
    { name: 'customer_id', label: 'Customer', type: 'select', options: customers },
    { name: 'address', label: 'Delivery address', full: true },
    { name: 'status', label: 'Status', type: 'select', default: 'pending', options: ['pending', 'assigned', 'in_transit', 'delivered', 'failed', 'cancelled'].map((v) => ({ value: v, label: v.replace('_', ' ') })) },
    { name: 'driver_name', label: 'Driver' },
    { name: 'scheduled_at', label: 'Scheduled', type: 'datetime' },
    { name: 'delivered_at', label: 'Delivered at', type: 'datetime' },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ], [customers]);

  return (
    <ResourcePage
      title="Deliveries"
      subtitle="Delivery orders, drivers and status. Customer notifications are sent when status changes."
      endpoint="/business/deliveries"
      createLabel="New delivery"
      emptyIcon="truck"
      emptyTitle="No deliveries yet"
      filters={[{ name: 'status', label: 'Status', options: ['pending', 'assigned', 'in_transit', 'delivered', 'failed', 'cancelled'].map((v) => ({ value: v, label: v.replace('_', ' ') })) }]}
      columns={[
        { key: 'reference', label: 'Reference', render: (r) => r.reference || `#${r.id}` },
        { key: 'address', label: 'Address', render: (r) => r.address || '—' },
        { key: 'driver_name', label: 'Driver', render: (r) => r.driver_name || <span className="muted">Unassigned</span> },
        { key: 'status', label: 'Status', render: (r) => STATUS_BADGE(r.status) },
      ]}
      fields={fields}
    />
  );
}

export function Documents() {
  return (
    <ResourcePage
      title="Documents"
      subtitle="Links to contracts, certificates and files. Upload files from Settings → Files for a private link."
      endpoint="/business/documents"
      createLabel="Add document"
      emptyIcon="file"
      emptyTitle="No documents"
      columns={[
        { key: 'title', label: 'Title', render: (r) => <strong>{r.title}</strong> },
        { key: 'kind', label: 'Type', render: (r) => r.kind || '—' },
        { key: 'url', label: 'Link', render: (r) => (r.url ? <a className="link" href={r.url} target="_blank" rel="noreferrer">Open</a> : '—') },
        { key: 'created_at', label: 'Added', render: (r) => date(r.created_at) },
      ]}
      fields={[
        { name: 'title', label: 'Title', required: true },
        { name: 'kind', label: 'Type', placeholder: 'e.g. Contract' },
        { name: 'url', label: 'Link', full: true, placeholder: 'https://… or /api/files/12' },
      ]}
    />
  );
}

export function Sales() {
  return (
    <LineDocPage
      endpoint="/business/sales"
      title="Sales"
      subtitle="Record what you sold. Paid sales reduce stock for linked products and feed every report."
      createLabel="Record sale"
      statuses={['paid', 'pending', 'refunded', 'cancelled']}
      dateField="sale_date"
      dateLabel="Sale date"
      numberKey="reference"
      emptyIcon="receipt"
    />
  );
}

export function Invoices() {
  return (
    <LineDocPage
      endpoint="/business/invoices"
      title="Invoices"
      subtitle="Bill customers and track what is still owed."
      createLabel="New invoice"
      statuses={['draft', 'sent', 'paid', 'overdue', 'cancelled']}
      withTax
      dateField="issue_date"
      dateLabel="Issue date"
      secondaryDateField="due_date"
      secondaryDateLabel="Due date"
      emptyIcon="file"
    />
  );
}

export function Quotations() {
  return (
    <LineDocPage
      endpoint="/business/quotations"
      title="Quotations"
      subtitle="Price work before it is approved. Accepted quotes can be copied into an invoice."
      createLabel="New quotation"
      statuses={['draft', 'sent', 'accepted', 'declined', 'expired']}
      withTax
      dateField="issue_date"
      dateLabel="Issue date"
      secondaryDateField="valid_until"
      secondaryDateLabel="Valid until"
      emptyIcon="clipboard"
    />
  );
}
