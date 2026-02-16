import { NextRequest, NextResponse } from 'next/server';
import RingCentralService, { RingCentralAccount } from '@/lib/ringcentral';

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
      faxes = await ringCentral.getFaxesByDateRange(start, end, {
        phoneNumber,
        direction,
      });
    } else {
      // Use daysBack (default)
      faxes = await ringCentral.getFaxes(Number(daysBack || 2), {
        phoneNumber,
        direction,
      });
    }

    // Return raw fax data as-is so we can see all available fields
    return NextResponse.json({
      success: true,
      message: startDate && endDate
        ? `Fetched ${faxes.length} faxes from ${startDate} to ${endDate}`
        : `Fetched ${faxes.length} faxes from the past ${daysBack || 2} days`,
      faxes: faxes, // Return raw data
      total: faxes.length,
    });
  } catch (error: any) {
    console.error('Error fetching faxes:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch faxes',
      },
      { status: 500 }
    );
  }
}

