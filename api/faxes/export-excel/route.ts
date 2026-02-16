import { NextRequest, NextResponse } from 'next/server';
import RingCentralService, { RingCentralAccount } from '@/lib/ringcentral';
import * as XLSX from 'xlsx';

const DEFAULT_ACCOUNT: RingCentralAccount = 'beth_israel';

export async function POST(request: NextRequest) {
  try {
    const { daysBack, startDate, endDate, phoneNumber, direction, account } = await request.json().catch(() => ({}));
    const rcAccount: RingCentralAccount = account === 'lhc' ? 'lhc' : DEFAULT_ACCOUNT;

    const ringCentral = new RingCentralService(rcAccount);

    // Authenticate with RingCentral
    await ringCentral.authenticate();

    let faxes;
    
    // Support both date range and daysBack
    if (startDate && endDate) {
      // Use date range
      const start = new Date(startDate);
      const end = new Date(endDate);
      faxes = await ringCentral.getFaxesByDateRange(start, end, { phoneNumber, direction });
    } else {
      faxes = await ringCentral.getFaxes(Number(daysBack || 2), { phoneNumber, direction });
    }

    // Extract only the "from" field from each fax
    const fromData = faxes.map((fax: any, index: number) => {
      const from = fax.from || {};
      return {
        'S.No': index + 1,
        'Phone Number': from.phoneNumber || '',
        'Name': from.name || '',
        'Location': from.location || '',
        'Fax ID': fax.id || '',
        'Creation Time': fax.creationTime || '',
        'Direction': fax.direction || '',
      };
    });

    // Create a new workbook and worksheet
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(fromData);

    // Set column widths for better readability
    const columnWidths = [
      { wch: 8 },   // S.No
      { wch: 18 },  // Phone Number
      { wch: 30 },  // Name
      { wch: 30 },  // Location
      { wch: 18 },  // Fax ID
      { wch: 25 },  // Creation Time
      { wch: 12 },  // Direction
    ];
    worksheet['!cols'] = columnWidths;

    // Add the worksheet to the workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, 'From Data');

    // Generate Excel file buffer - use nodebuffer for Node.js
    const excelBuffer = XLSX.write(workbook, { 
      type: 'buffer', 
      bookType: 'xlsx',
      compression: true,
    });

    // Generate filename with date range (sanitize for filename)
    let filename = 'fax_from_data';
    if (startDate && endDate) {
      const start = startDate.replace(/-/g, '');
      const end = endDate.replace(/-/g, '');
      filename = `fax_from_data_${start}_to_${end}`;
    } else {
      filename = `fax_from_data_last_${daysBack || 2}_days`;
    }
    filename = filename + '.xlsx';

    const buffer = Buffer.isBuffer(excelBuffer) ? excelBuffer : Buffer.from(excelBuffer as ArrayBuffer);

    // NextResponse accepts Uint8Array / ArrayBuffer (Buffer not in BodyInit type in some envs)
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        'Content-Length': buffer.length.toString(),
      },
    });
  } catch (error: any) {
    console.error('Error exporting faxes to Excel:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to export faxes to Excel',
      },
      { status: 500 }
    );
  }
}
