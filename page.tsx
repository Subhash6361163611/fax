'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import Loader from './components/Loader';
import styles from './page.module.css';

// Use any type to accept all fields from API response
type Fax = any;

export default function Home() {
  const router = useRouter();
  const [faxes, setFaxes] = useState<Fax[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [daysBack, setDaysBack] = useState(2);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [fetchMode, setFetchMode] = useState<'days' | 'range'>('days');
  const [selectedFax, setSelectedFax] = useState<any | null>(null);
  const [loadingFax, setLoadingFax] = useState(false);
  const [faxError, setFaxError] = useState<string | null>(null);
  const [viewingAttachment, setViewingAttachment] = useState<{ uri: string; contentType: string } | null>(null);
  const [loadingAttachment, setLoadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [updatingRingCentral, setUpdatingRingCentral] = useState(false);
  const [updateRingCentralMessage, setUpdateRingCentralMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insights, setInsights] = useState<{
    totalEntries: number;
    uploadedDA: number;
    readStatus: number;
    both: number;
  } | null>(null);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'incomingByNumber'>('all');
  const [phoneNumberFilter, setPhoneNumberFilter] = useState('');
  const [ringCentralAccount, setRingCentralAccount] = useState<'lhc' | 'beth_israel'>('beth_israel');

  const fetchFaxes = async () => {
    // For now, we'll just show a message to sync
    // Later we can fetch from storage if needed
    setLoading(false);
  };

  const syncFaxes = async () => {
    try {
      setSyncing(true);
      setSyncMessage(null);
      
      const requestBody: any = {
        filterType,
        account: ringCentralAccount,
      };
      if (fetchMode === 'range' && startDate && endDate) {
        requestBody.startDate = startDate;
        requestBody.endDate = endDate;
      } else {
        requestBody.daysBack = daysBack;
      }

      // When using the incoming-by-number option, also send filters to the API
      if (filterType === 'incomingByNumber' && phoneNumberFilter.trim()) {
        requestBody.phoneNumber = phoneNumberFilter.trim();
        requestBody.direction = 'Inbound';
      }
      
      const response = await fetch('/api/faxes/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      const data = await response.json();
      if (data.success) {
        setSyncMessage(data.message);
        // Display the fetched faxes directly
        setFaxes(data.faxes || []);
      } else {
        setSyncMessage(`Error: ${data.error}`);
      }
    } catch (error: any) {
      setSyncMessage(`Error: ${error.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const viewAttachment = async (attachmentUri: string, contentType: string) => {
    console.log('viewAttachment called with:', { attachmentUri, contentType });
    setLoadingAttachment(true);
    setAttachmentError(null);
    setViewingAttachment({ uri: attachmentUri, contentType });
    
    // The iframe/img will trigger the API call when it loads
    // We keep loading state true until the iframe/img loads or errors
  };

  const fetchFaxById = async (faxUri: string) => {
    try {
      setLoadingFax(true);
      setFaxError(null);
      setSelectedFax(null);
      
      const response = await fetch(`/api/faxes/${encodeURIComponent(faxUri.split('/').pop() || '')}?uri=${encodeURIComponent(faxUri)}&account=${ringCentralAccount}`);
      const data = await response.json();
      
      if (data.success) {
        setSelectedFax(data.fax);
      } else {
        setFaxError(data.error || 'Failed to fetch fax');
      }
    } catch (error: any) {
      setFaxError(error.message || 'Failed to fetch fax');
    } finally {
      setLoadingFax(false);
    }
  };

  const fetchAndUpdateDB = async () => {
    try {
      setUpdating(true);
      setUpdateMessage(null);
      
      const requestBody: any = {
        filterType,
        account: ringCentralAccount,
      };
      if (fetchMode === 'range' && startDate && endDate) {
        requestBody.startDate = startDate;
        requestBody.endDate = endDate;
      } else {
        requestBody.daysBack = daysBack;
      }

      if (filterType === 'incomingByNumber' && phoneNumberFilter.trim()) {
        requestBody.phoneNumber = phoneNumberFilter.trim();
        requestBody.direction = 'Inbound';
      }
      
      const response = await fetch('/api/faxes/fetch-and-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      const data = await response.json();
      if (data.success) {
        setUpdateMessage(data.message);
        // Optionally refresh the list
        // await fetchFaxes();
      } else {
        setUpdateMessage(`Error: ${data.error}`);
      }
    } catch (error: any) {
      setUpdateMessage(`Error: ${error.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const exportToExcel = async () => {
    try {
      setExporting(true);
      setExportMessage(null);
      
      const requestBody: any = { account: ringCentralAccount };
      if (fetchMode === 'range' && startDate && endDate) {
        requestBody.startDate = startDate;
        requestBody.endDate = endDate;
      } else {
        requestBody.daysBack = daysBack;
      }
      if (filterType === 'incomingByNumber' && phoneNumberFilter.trim()) {
        requestBody.phoneNumber = phoneNumberFilter.trim();
        requestBody.direction = 'Inbound';
      }
      
      const response = await fetch('/api/faxes/export-excel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Failed to export' }));
        throw new Error(errorData.error || 'Failed to export to Excel');
      }
      
      // Get the blob and trigger download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.style.display = 'none';
      
      // Get filename from Content-Disposition header or use default
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'fax_from_data.xlsx';
      if (contentDisposition) {
        // Try to get filename from filename* (RFC 5987) first
        const filenameStarMatch = contentDisposition.match(/filename\*=UTF-8''(.+?)(?:;|$)/i);
        if (filenameStarMatch) {
          filename = decodeURIComponent(filenameStarMatch[1]);
        } else {
          // Fallback to regular filename
          const filenameMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
          if (filenameMatch) {
            filename = filenameMatch[1].trim();
          }
        }
      }
      
      // Ensure filename ends with .xlsx
      if (!filename.toLowerCase().endsWith('.xlsx')) {
        filename = filename.replace(/\.xlsxl?$/i, '') + '.xlsx';
      }
      
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      
      // Clean up
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }, 100);
      
      setExportMessage('Excel file downloaded successfully!');
    } catch (error: any) {
      setExportMessage(`Error: ${error.message || 'Failed to export to Excel'}`);
    } finally {
      setExporting(false);
    }
  };

  const updateRingCentralReadStatus = async () => {
    try {
      setUpdatingRingCentral(true);
      setUpdateRingCentralMessage(null);
      
      const response = await fetch('/api/faxes/update-ringcentral', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ account: ringCentralAccount }),
      });
      
      const data = await response.json();
      if (data.success) {
        setUpdateRingCentralMessage(
          `Success: ${data.message} (Updated: ${data.updated}, Failed: ${data.failed})`
        );
      } else {
        setUpdateRingCentralMessage(`Error: ${data.error || 'Failed to update RingCentral'}`);
      }
    } catch (error: any) {
      setUpdateRingCentralMessage(`Error: ${error.message || 'Failed to update RingCentral'}`);
    } finally {
      setUpdatingRingCentral(false);
    }
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const fetchDBInsights = async () => {
    try {
      setLoadingInsights(true);
      setInsightsError(null);
      
      const response = await fetch('/api/faxes/insights', {
        method: 'GET',
      });
      
      const data = await response.json();
      if (data.success) {
        setInsights(data.insights);
      } else {
        setInsightsError(data.error || 'Failed to fetch DB insights');
      }
    } catch (error: any) {
      setInsightsError(`Error: ${error.message || 'Failed to fetch DB insights'}`);
    } finally {
      setLoadingInsights(false);
    }
  };

  useEffect(() => {
    fetchFaxes();
  }, []);

  // Apply client-side filtering so UI always matches the selected option
  const filteredFaxes = faxes.filter((fax: any) => {
    if (filterType === 'incomingByNumber') {
      if (fax.direction !== 'Inbound') return false;
      const query = phoneNumberFilter.trim();
      if (query) {
        const fromNumber = fax.from?.phoneNumber || '';
        return fromNumber.includes(query);
      }
    }
    return true;
  });

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1>Fax Automation Dashboard</h1>
          <div className={styles.syncControls}>
          <div className={styles.fetchModeSelector}>
            <label>
              <input
                type="radio"
                value="days"
                checked={fetchMode === 'days'}
                onChange={() => setFetchMode('days')}
              />
              Days Back
            </label>
            <label>
              <input
                type="radio"
                value="range"
                checked={fetchMode === 'range'}
                onChange={() => setFetchMode('range')}
              />
              Date Range
            </label>
          </div>

          {/* Fetch type selector: all vs incoming by number */}
          <div className={styles.fetchModeSelector}>
            <label>
              <input
                type="radio"
                value="all"
                checked={filterType === 'all'}
                onChange={() => setFilterType('all')}
              />
              All Faxes
            </label>
            <label>
              <input
                type="radio"
                value="incomingByNumber"
                checked={filterType === 'incomingByNumber'}
                onChange={() => setFilterType('incomingByNumber')}
              />
              Incoming by Number
            </label>
          </div>

          {filterType === 'incomingByNumber' && (
            <label>
              Fax Number:
              <input
                type="text"
                value={phoneNumberFilter}
                onChange={(e) => setPhoneNumberFilter(e.target.value)}
                placeholder="e.g. +15551234567"
                className={styles.dateInput}
              />
            </label>
          )}
          
          {fetchMode === 'days' ? (
            <label>
              Days:
              <input
                type="number"
                value={daysBack}
                onChange={(e) => setDaysBack(Number(e.target.value))}
                min="1"
                max="30"
                className={styles.daysInput}
              />
            </label>
          ) : (
            <>
              <label>
                Start Date:
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={styles.dateInput}
                />
              </label>
              <label>
                End Date:
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={styles.dateInput}
                />
              </label>
            </>
          )}
          
          <button
            onClick={syncFaxes}
            disabled={
              syncing ||
              (fetchMode === 'range' && (!startDate || !endDate)) ||
              (filterType === 'incomingByNumber' && !phoneNumberFilter.trim())
            }
            className={styles.syncButton}
          >
            {syncing ? 'Syncing...' : 'Get Faxes'}
          </button>
          <button
            onClick={fetchAndUpdateDB}
            disabled={updating || syncing || (fetchMode === 'range' && (!startDate || !endDate))}
            className={styles.updateButton}
          >
            {updating ? 'Updating DB...' : 'Fetch and Update DB'}
          </button>
          <button
            onClick={exportToExcel}
            disabled={exporting || syncing || (fetchMode === 'range' && (!startDate || !endDate))}
            className={styles.exportButton}
          >
            {exporting ? 'Exporting...' : '📥 Export "From" to Excel'}
          </button>
          <button
            onClick={updateRingCentralReadStatus}
            disabled={updatingRingCentral || updating || syncing}
            className={styles.updateRingCentralButton}
          >
            {updatingRingCentral ? 'Updating...' : '🔄 Update RingCentral'}
          </button>
          <button
            onClick={fetchDBInsights}
            disabled={loadingInsights}
            className={styles.insightsButton}
          >
            {loadingInsights ? 'Loading...' : '📊 Get DB Insights'}
          </button>
          </div>
        </div>
        <div className={styles.headerRight}>
          <div className={styles.accountFilter}>
            <span className={styles.accountFilterLabel}>Account</span>
            <select
              value={ringCentralAccount}
              onChange={(e) => setRingCentralAccount(e.target.value as 'lhc' | 'beth_israel')}
              className={styles.accountFilterSelect}
              aria-label="RingCentral account"
            >
              <option value="beth_israel">Beth Israel</option>
              <option value="lhc">LHC</option>
            </select>
          </div>
          <button type="button" onClick={logout} className={styles.logoutButton} aria-label="Log out">
            Log out
          </button>
        </div>
      </header>

      {syncMessage && (
        <div
          className={`${styles.message} ${
            syncMessage.includes('Error') ? styles.error : styles.success
          }`}
        >
          {syncMessage}
        </div>
      )}

      {updateMessage && (
        <div
          className={`${styles.message} ${
            updateMessage.includes('Error') ? styles.error : styles.success
          }`}
        >
          {updateMessage}
        </div>
      )}

      {exportMessage && (
        <div
          className={`${styles.message} ${
            exportMessage.includes('Error') ? styles.error : styles.success
          }`}
        >
          {exportMessage}
        </div>
      )}

      {updateRingCentralMessage && (
        <div
          className={`${styles.message} ${
            updateRingCentralMessage.includes('Error') ? styles.error : styles.success
          }`}
        >
          {updateRingCentralMessage}
        </div>
      )}

      {insightsError && (
        <div className={`${styles.message} ${styles.error}`}>
          {insightsError}
        </div>
      )}

      {/* DB Insights Section */}
      {insights && (
        <div className={styles.insightsSection}>
          <h2 className={styles.insightsTitle}>Database Insights</h2>
          
          {/* Insights Cards */}
          <div className={styles.summaryCards}>
            <div className={styles.summaryCard}>
              <div className={styles.summaryCardLabel}>Total Entries</div>
              <div className={styles.summaryCardValue}>{insights.totalEntries}</div>
            </div>
            <div className={styles.summaryCard}>
              <div className={styles.summaryCardLabel}>Uploaded to DA</div>
              <div className={`${styles.summaryCardValue} ${styles.uploadedDAValue}`}>
                {insights.uploadedDA}
              </div>
            </div>
            <div className={styles.summaryCard}>
              <div className={styles.summaryCardLabel}>Read Status</div>
              <div className={`${styles.summaryCardValue} ${styles.readValue}`}>
                {insights.readStatus}
              </div>
            </div>
            <div className={styles.summaryCard}>
              <div className={styles.summaryCardLabel}>Both (DA + Read)</div>
              <div className={`${styles.summaryCardValue} ${styles.bothValue}`}>
                {insights.both}
              </div>
            </div>
          </div>

          {/* Chart Visualization */}
          <div className={styles.chartContainer}>
            <h3 className={styles.chartTitle}>Visualization</h3>
            <div className={styles.barChart}>
              <div className={styles.barChartItem}>
                <div className={styles.barChartLabel}>Total</div>
                <div className={styles.barChartBarContainer}>
                  <div
                    className={styles.barChartBar}
                    style={{
                      width: `${insights.totalEntries > 0 ? (insights.totalEntries / insights.totalEntries) * 100 : 0}%`,
                      backgroundColor: '#0070f3',
                    }}
                  >
                    <span className={styles.barChartValue}>{insights.totalEntries}</span>
                  </div>
                </div>
              </div>
              <div className={styles.barChartItem}>
                <div className={styles.barChartLabel}>Uploaded DA</div>
                <div className={styles.barChartBarContainer}>
                  <div
                    className={styles.barChartBar}
                    style={{
                      width: `${insights.totalEntries > 0 ? (insights.uploadedDA / insights.totalEntries) * 100 : 0}%`,
                      backgroundColor: '#28a745',
                    }}
                  >
                    <span className={styles.barChartValue}>{insights.uploadedDA}</span>
                  </div>
                </div>
              </div>
              <div className={styles.barChartItem}>
                <div className={styles.barChartLabel}>Read</div>
                <div className={styles.barChartBarContainer}>
                  <div
                    className={styles.barChartBar}
                    style={{
                      width: `${insights.totalEntries > 0 ? (insights.readStatus / insights.totalEntries) * 100 : 0}%`,
                      backgroundColor: '#4caf50',
                    }}
                  >
                    <span className={styles.barChartValue}>{insights.readStatus}</span>
                  </div>
                </div>
              </div>
              <div className={styles.barChartItem}>
                <div className={styles.barChartLabel}>Both</div>
                <div className={styles.barChartBarContainer}>
                  <div
                    className={styles.barChartBar}
                    style={{
                      width: `${insights.totalEntries > 0 ? (insights.both / insights.totalEntries) * 100 : 0}%`,
                      backgroundColor: '#17a2b8',
                    }}
                  >
                    <span className={styles.barChartValue}>{insights.both}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className={styles.main}>
        {loading ? (
          <Loader message="Loading faxes..." />
        ) : faxes.length === 0 ? (
          <div className={styles.empty}>
            <p>No faxes found. Click "Sync Faxes" to fetch fax metadata from RingCentral for the past {daysBack} days.</p>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className={styles.summaryCards}>
              <div className={styles.summaryCard}>
                <div className={styles.summaryCardLabel}>All Faxes</div>
                <div className={styles.summaryCardValue}>{faxes.length}</div>
              </div>
              <div className={styles.summaryCard}>
                <div className={styles.summaryCardLabel}>Read Faxes</div>
                <div className={`${styles.summaryCardValue} ${styles.readValue}`}>
                  {faxes.filter((fax: any) => fax.readStatus === 'Read').length}
                </div>
              </div>
              <div className={styles.summaryCard}>
                <div className={styles.summaryCardLabel}>Unread Faxes</div>
                <div className={`${styles.summaryCardValue} ${styles.unreadValue}`}>
                  {faxes.filter((fax: any) => fax.readStatus === 'Unread' || !fax.readStatus).length}
                </div>
              </div>
            </div>

            <div className={styles.faxList}>
            {filteredFaxes.map((fax: any, index: number) => (
              <div 
                key={fax.id || index} 
                className={`${styles.faxCard} ${selectedFax?.id === fax.id ? styles.selected : ''}`}
                onClick={() => fax.uri && fetchFaxById(fax.uri)}
                style={{ cursor: fax.uri ? 'pointer' : 'default' }}
              >
                <div className={styles.faxHeader}>
                  <div className={styles.faxTitle}>
                    <h3>Fax #{index + 1}</h3>
                    <span className={styles.faxId}>ID: {fax.id}</span>
                  </div>
                  {fax.direction && (
                    <span
                      className={`${styles.direction} ${
                        fax.direction === 'Inbound'
                          ? styles.inbound
                          : styles.outbound
                      }`}
                    >
                      {fax.direction}
                    </span>
                  )}
                  {fax.readStatus && (
                    <span className={styles.readStatus}>
                      {fax.readStatus === 'Read' ? '✓ Read' : '○ Unread'}
                    </span>
                  )}
                </div>
                
                {/* Important Fields Section */}
                <div className={styles.importantFields}>
                  <div className={styles.detailRow}>
                    <strong>From:</strong>
                    <span>
                      {fax.from?.phoneNumber || 'N/A'}
                      {fax.from?.name && ` (${fax.from.name})`}
                      {fax.from?.location && ` - ${fax.from.location}`}
                    </span>
                  </div>
                  
                  <div className={styles.detailRow}>
                    <strong>Received:</strong>
                    <span>
                      {fax.creationTime
                        ? format(new Date(fax.creationTime), 'PPpp')
                        : 'N/A'}
                    </span>
                  </div>
                  
                  {fax.faxPageCount && (
                    <div className={styles.detailRow}>
                      <strong>Pages:</strong>
                      <span>{fax.faxPageCount}</span>
                    </div>
                  )}
                  
                  {fax.faxResolution && (
                    <div className={styles.detailRow}>
                      <strong>Resolution:</strong>
                      <span>{fax.faxResolution}</span>
                    </div>
                  )}
                  
                  {fax.attachments && fax.attachments.length > 0 && (
                    <div className={styles.detailRow}>
                      <strong>Attachment:</strong>
                      <div className={styles.attachmentLinks}>
                        {fax.attachments.map((attachment: any, idx: number) => (
                          <button
                            key={idx}
                            className={styles.attachmentButton}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!attachment.errorCode && attachment.uri) {
                                viewAttachment(attachment.uri, attachment.contentType || 'application/pdf');
                              }
                            }}
                            disabled={!!attachment.errorCode}
                            title={attachment.errorCode ? `Error: ${attachment.errorCode}` : 'Click to view'}
                          >
                            📎 {attachment.contentType || 'PDF'}
                            {attachment.errorCode && (
                              <span className={styles.errorBadge}>
                                {' '}(Error: {attachment.errorCode})
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Expandable All Fields Section */}
                <details className={styles.allFieldsSection}>
                  <summary className={styles.summary}>View All Fields (Raw Data)</summary>
                  <div className={styles.faxDetails}>
                    {Object.entries(fax).map(([key, value]) => {
                      if (typeof value === 'function') return null;
                      
                      let displayValue: string;
                      if (value === null || value === undefined) {
                        displayValue = 'null/undefined';
                      } else if (typeof value === 'object') {
                        try {
                          displayValue = JSON.stringify(value, null, 2);
                        } catch {
                          displayValue = String(value);
                        }
                      } else {
                        displayValue = String(value);
                      }
                      
                      return (
                        <div key={key} className={styles.detailRow}>
                          <strong>{key}:</strong>
                          <pre className={styles.fieldValue}>
                            {displayValue}
                          </pre>
                        </div>
                      );
                    })}
                  </div>
                </details>
              </div>
            ))}
            </div>
          </>
        )}
      </main>

      {/* Fax Details Modal/Overlay */}
      {selectedFax && (
        <div className={styles.modalOverlay} onClick={() => setSelectedFax(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Fax Details (API Response)</h2>
              <button 
                className={styles.closeButton}
                onClick={() => setSelectedFax(null)}
              >
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              {loadingFax ? (
                <Loader message="Loading fax details..." />
              ) : faxError ? (
                <div className={styles.errorMessage}>Error: {faxError}</div>
              ) : (
                <pre className={styles.jsonResponse}>
                  {JSON.stringify(selectedFax, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Attachment Viewer Modal */}
      {viewingAttachment && (
        <div className={styles.modalOverlay} onClick={() => {
          setViewingAttachment(null);
          setLoadingAttachment(false);
          setAttachmentError(null);
        }}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Fax Document</h2>
              <button 
                className={styles.closeButton}
                onClick={() => {
                  setViewingAttachment(null);
                  setLoadingAttachment(false);
                  setAttachmentError(null);
                }}
              >
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              {loadingAttachment && !attachmentError && (
                <Loader message="Loading document... This may take a moment." />
              )}
              {attachmentError && (
                <div className={styles.errorMessage}>
                  <p><strong>Error loading document:</strong></p>
                  <p>{attachmentError}</p>
                  <p style={{ fontSize: '12px', marginTop: '12px' }}>
                    This might be due to rate limiting. Please wait a moment and try again.
                  </p>
                </div>
              )}
              {viewingAttachment && !attachmentError && (
                <>
                  {viewingAttachment.contentType === 'application/pdf' ? (
                    <iframe
                      key={viewingAttachment.uri}
                      src={`/api/files/document?uri=${encodeURIComponent(viewingAttachment.uri)}&account=${ringCentralAccount}`}
                      className={styles.pdfViewer}
                      title="Fax Document"
                      onLoad={() => {
                        console.log('PDF iframe loaded - API call successful');
                        setLoadingAttachment(false);
                      }}
                      onError={(e) => {
                        console.error('PDF iframe error:', e);
                        setLoadingAttachment(false);
                        setAttachmentError('Failed to load PDF. The document may be unavailable or there was a rate limit error.');
                      }}
                    />
                  ) : (
                    <img
                      key={viewingAttachment.uri}
                      src={`/api/files/document?uri=${encodeURIComponent(viewingAttachment.uri)}&account=${ringCentralAccount}`}
                      alt="Fax Document"
                      className={styles.imageViewer}
                      onLoad={() => {
                        console.log('Image loaded - API call successful');
                        setLoadingAttachment(false);
                      }}
                      onError={(e) => {
                        console.error('Image error:', e);
                        setLoadingAttachment(false);
                        setAttachmentError('Failed to load image. The document may be unavailable or there was a rate limit error.');
                      }}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

