import { NextRequest, NextResponse } from 'next/server';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const collectionName = 'faxes';

    // Get all faxes to calculate counts
    const allFaxesQuery = query(collection(db, collectionName));
    const allFaxesSnapshot = await getDocs(allFaxesQuery);
    
    const totalCount = allFaxesSnapshot.size;
    
    // Count entries where isUploadedDA is true
    const uploadedDAQuery = query(
      collection(db, collectionName),
      where('isUploadedDA', '==', true)
    );
    const uploadedDASnapshot = await getDocs(uploadedDAQuery);
    const uploadedDACount = uploadedDASnapshot.size;

    // Count entries where readStatus is "Read"
    const readStatusQuery = query(
      collection(db, collectionName),
      where('readStatus', '==', 'Read')
    );
    const readStatusSnapshot = await getDocs(readStatusQuery);
    const readStatusCount = readStatusSnapshot.size;

    // Count entries where both isUploadedDA is true AND readStatus is "Read"
    const bothQuery = query(
      collection(db, collectionName),
      where('isUploadedDA', '==', true),
      where('readStatus', '==', 'Read')
    );
    const bothSnapshot = await getDocs(bothQuery);
    const bothCount = bothSnapshot.size;

    return NextResponse.json({
      success: true,
      insights: {
        totalEntries: totalCount,
        uploadedDA: uploadedDACount,
        readStatus: readStatusCount,
        both: bothCount,
      },
    });
  } catch (error: any) {
    console.error('Error fetching DB insights:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch DB insights',
      },
      { status: 500 }
    );
  }
}
