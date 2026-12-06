import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

export default function DashboardTable({ headers, rows, emptyMessage }) {
  if (!rows.length) {
    return <div className="px-5 py-10 text-center text-sm text-muted">{emptyMessage}</div>;
  }

  return (
    <Table className="border-collapse text-left">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {headers.map((header, index) => (
            <TableHead className="border-b border-line px-4 py-3" key={index}>
                {header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ id, cells }) => (
          <TableRow key={id}>
            {cells.map((cell, index) => (
              <TableCell key={index}>{cell}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
