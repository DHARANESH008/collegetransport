import React, { useState, useRef } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  CircularProgress,
  Alert,
  IconButton,
  Divider,
  LinearProgress
} from '@mui/material';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
  FileText,
  HelpCircle,
  RefreshCw
} from 'lucide-react';
import * as XLSX from 'xlsx';

/**
 * Universal Master Bulk Upload Modal
 * Supports drag-and-drop, Excel (.xlsx, .xls) & CSV (.csv) parsing,
 * column normalization, live client validation, template generation, and batch upload.
 */
export const BulkUploadModal = ({
  open,
  onClose,
  title,
  entityName,
  columns,
  sampleRows,
  onUpload,
  onSuccess
}) => {
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState([]);
  const [validatedRows, setValidatedRows] = useState([]);
  const [parsing, setParsing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const resetState = () => {
    setFile(null);
    setParsedData([]);
    setValidatedRows([]);
    setParsing(false);
    setUploading(false);
    setUploadResult(null);
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (uploading) return;
    resetState();
    onClose();
  };

  // -------------------------------------------------------------
  // Template Generator (Excel & CSV)
  // -------------------------------------------------------------
  const handleDownloadTemplate = (format = 'xlsx') => {
    const headers = columns.map((col) => col.label);
    const rows = sampleRows.map((sample) =>
      columns.map((col) => (sample[col.key] !== undefined ? sample[col.key] : ''))
    );

    const aoa = [headers, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // Set column widths
    ws['!cols'] = columns.map(() => ({ wch: 22 }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `${entityName}_Template`);

    const filename = `${entityName}_Bulk_Upload_Template.${format}`;
    if (format === 'csv') {
      XLSX.writeFile(wb, filename, { bookType: 'csv' });
    } else {
      XLSX.writeFile(wb, filename, { bookType: 'xlsx' });
    }
  };

  // -------------------------------------------------------------
  // Column Header Matcher & Normalizer
  // -------------------------------------------------------------
  const normalizeKey = (rawHeader) => {
    if (!rawHeader) return '';
    const clean = String(rawHeader).toLowerCase().replace(/[^a-z0-9]/g, '');

    for (const col of columns) {
      const candidates = [
        col.key.toLowerCase(),
        col.label.toLowerCase().replace(/[^a-z0-9]/g, ''),
        ...(col.aliases || []).map((a) => a.toLowerCase().replace(/[^a-z0-9]/g, ''))
      ];
      if (candidates.includes(clean)) {
        return col.key;
      }
    }
    return null;
  };

  // -------------------------------------------------------------
  // File Parsing via SheetJS (xlsx)
  // -------------------------------------------------------------
  const processFile = (selectedFile) => {
    if (!selectedFile) return;

    setErrorMsg('');
    setUploadResult(null);
    setFile(selectedFile);
    setParsing(true);

    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) {
          throw new Error('The uploaded file does not contain any readable sheets');
        }

        const worksheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

        if (rawJson.length < 2) {
          throw new Error('File must contain a header row and at least 1 record');
        }

        const rawHeaders = rawJson[0];
        const headerKeyMap = {};
        rawHeaders.forEach((h, idx) => {
          const matchedKey = normalizeKey(h);
          if (matchedKey) {
            headerKeyMap[idx] = matchedKey;
          }
        });

        // Convert data rows into normalized entity objects
        const dataRows = [];
        for (let r = 1; r < rawJson.length; r++) {
          const rowArr = rawJson[r];
          // Skip completely empty rows
          if (!rowArr || rowArr.every((cell) => cell === '' || cell === null || cell === undefined)) {
            continue;
          }

          const entityObj = {};
          Object.keys(headerKeyMap).forEach((colIdx) => {
            const key = headerKeyMap[colIdx];
            const val = rowArr[colIdx];
            entityObj[key] = typeof val === 'string' ? val.trim() : val;
          });

          dataRows.push(entityObj);
        }

        if (dataRows.length === 0) {
          throw new Error('No valid data records found below the header row');
        }

        // Validate each row
        const evaluated = dataRows.map((row, idx) => {
          const errors = [];
          for (const col of columns) {
            const val = row[col.key];
            if (col.required && (val === undefined || val === null || String(val).trim() === '')) {
              errors.push(`${col.label} is required`);
            } else if (col.validate && val !== undefined && val !== null && String(val).trim() !== '') {
              const validationErr = col.validate(val, row);
              if (validationErr) errors.push(validationErr);
            }
          }
          return {
            rowIndex: idx + 1,
            data: row,
            isValid: errors.length === 0,
            errors
          };
        });

        setParsedData(dataRows);
        setValidatedRows(evaluated);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to read or parse file');
      } finally {
        setParsing(false);
      }
    };

    reader.onerror = () => {
      setErrorMsg('Error reading uploaded file');
      setParsing(false);
    };

    reader.readAsArrayBuffer(selectedFile);
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // -------------------------------------------------------------
  // Submit Bulk Upload to Backend
  // -------------------------------------------------------------
  const handleUploadSubmit = async () => {
    if (parsedData.length === 0) return;

    setUploading(true);
    setErrorMsg('');
    setUploadResult(null);

    try {
      // Send parsed data to backend bulk endpoint
      const res = await onUpload(parsedData);
      setUploadResult(res.data || res);
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Bulk upload failed on server');
    } finally {
      setUploading(false);
    }
  };

  const validCount = validatedRows.filter((r) => r.isValid).length;
  const invalidCount = validatedRows.length - validCount;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 4,
          backgroundColor: '#0f172a',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: '#f8fafc',
          maxHeight: '90vh'
        }
      }}
    >
      {/* Dialog Header */}
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              p: 1.2,
              borderRadius: 3,
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <UploadCloud size={22} />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#f8fafc' }}>
              {title || `Bulk Upload ${entityName}`}
            </Typography>
            <Typography variant="caption" sx={{ color: '#94a3b8' }}>
              Upload Excel (.xlsx, .xls) or CSV (.csv) to import multiple records instantly
            </Typography>
          </Box>
        </Box>
        <IconButton onClick={handleClose} disabled={uploading} sx={{ color: '#94a3b8' }}>
          <X size={20} />
        </IconButton>
      </DialogTitle>

      <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.08)' }} />

      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 2.5 }}>
        {/* Step 1: Download Sample Templates */}
        <Box
          sx={{
            p: 2,
            borderRadius: 3,
            backgroundColor: 'rgba(59, 130, 246, 0.08)',
            border: '1px solid rgba(59, 130, 246, 0.2)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 2
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <FileSpreadsheet size={24} color="#60a5fa" />
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#f8fafc' }}>
                Need the official format? Download sample template
              </Typography>
              <Typography variant="caption" sx={{ color: '#cbd5e1' }}>
                Pre-formatted headers matching system requirements with example data.
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              size="small"
              variant="contained"
              color="primary"
              startIcon={<Download size={15} />}
              onClick={() => handleDownloadTemplate('xlsx')}
              sx={{ borderRadius: 2, fontWeight: 700, textTransform: 'none' }}
            >
              Excel (.xlsx)
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="primary"
              startIcon={<Download size={15} />}
              onClick={() => handleDownloadTemplate('csv')}
              sx={{ borderRadius: 2, fontWeight: 700, textTransform: 'none' }}
            >
              CSV (.csv)
            </Button>
          </Box>
        </Box>

        {/* Step 2: Upload Dropzone */}
        {!file && (
          <Box
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            sx={{
              p: 4,
              border: '2px dashed rgba(255, 255, 255, 0.2)',
              borderRadius: 4,
              textAlign: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.02)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              '&:hover': {
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59, 130, 246, 0.05)'
              }
            }}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx, .xls, .csv"
              style={{ display: 'none' }}
            />
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 12px auto'
              }}
            >
              <UploadCloud size={28} color="#60a5fa" />
            </Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#f8fafc' }}>
              Drag & Drop your Excel or CSV file here, or{' '}
              <span style={{ color: '#3b82f6', textDecoration: 'underline' }}>Browse</span>
            </Typography>
            <Typography variant="caption" sx={{ color: '#94a3b8', mt: 0.5, display: 'block' }}>
              Supported formats: .xlsx, .xls, .csv (Max 1,000 rows per batch)
            </Typography>
          </Box>
        )}

        {/* File Selected Badge */}
        {file && (
          <Box
            sx={{
              p: 2,
              borderRadius: 3,
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <FileText size={22} color="#34d399" />
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 700, color: '#f8fafc' }}>
                  {file.name}
                </Typography>
                <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                  {(file.size / 1024).toFixed(1)} KB • {parsedData.length} records detected
                </Typography>
              </Box>
            </Box>
            <Button
              size="small"
              color="error"
              onClick={resetState}
              disabled={uploading}
              startIcon={<X size={15} />}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Change File
            </Button>
          </Box>
        )}

        {/* Parsing Loader */}
        {parsing && (
          <Box sx={{ textAlign: 'center', py: 3 }}>
            <CircularProgress size={30} />
            <Typography variant="caption" sx={{ display: 'block', mt: 1, color: '#94a3b8' }}>
              Reading and validating sheet records...
            </Typography>
          </Box>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <Alert severity="error" sx={{ borderRadius: 3 }}>
            {errorMsg}
          </Alert>
        )}

        {/* Upload Success / Result Summary */}
        {uploadResult && (
          <Box
            sx={{
              p: 2.5,
              borderRadius: 3,
              backgroundColor: uploadResult.failureCount > 0 ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
              border: `1px solid ${uploadResult.failureCount > 0 ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
              {uploadResult.failureCount === 0 ? (
                <CheckCircle2 size={22} color="#10b981" />
              ) : (
                <AlertTriangle size={22} color="#f59e0b" />
              )}
              <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#f8fafc' }}>
                Batch Import Completed: {uploadResult.successCount} of {uploadResult.totalRows} succeeded
              </Typography>
            </Box>

            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 1.5 }}>
              <Chip
                label={`Total: ${uploadResult.totalRows}`}
                size="small"
                sx={{ backgroundColor: 'rgba(255,255,255,0.06)', color: '#cbd5e1', fontWeight: 700 }}
              />
              <Chip
                label={`Imported: ${uploadResult.successCount}`}
                size="small"
                color="success"
                sx={{ fontWeight: 700 }}
              />
              {uploadResult.failureCount > 0 && (
                <Chip
                  label={`Skipped / Errors: ${uploadResult.failureCount}`}
                  size="small"
                  color="error"
                  sx={{ fontWeight: 700 }}
                />
              )}
            </Box>

            {uploadResult.errors && uploadResult.errors.length > 0 && (
              <Box sx={{ mt: 1.5, maxHeight: 150, overflowY: 'auto', p: 1.5, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.3)' }}>
                <Typography variant="caption" sx={{ color: '#ef4444', fontWeight: 700, display: 'block', mb: 0.5 }}>
                  Issues Encountered:
                </Typography>
                {uploadResult.errors.map((err, i) => (
                  <Typography key={i} variant="caption" sx={{ display: 'block', color: '#fca5a5', fontSize: '0.78rem' }}>
                    • {err}
                  </Typography>
                ))}
              </Box>
            )}
          </Box>
        )}

        {/* Step 3: Live Preview Table (Before Upload) */}
        {!uploadResult && validatedRows.length > 0 && (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#f8fafc' }}>
                  Data Preview & Verification
                </Typography>
                <Chip
                  label={`${validCount} Valid`}
                  size="small"
                  color="success"
                  sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                />
                {invalidCount > 0 && (
                  <Chip
                    label={`${invalidCount} Invalid`}
                    size="small"
                    color="error"
                    sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                  />
                )}
              </Box>
              <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                Showing first {Math.min(validatedRows.length, 50)} rows
              </Typography>
            </Box>

            <TableContainer
              component={Paper}
              sx={{
                maxHeight: 280,
                borderRadius: 3,
                backgroundColor: 'rgba(15, 23, 42, 0.7)',
                border: '1px solid rgba(255, 255, 255, 0.08)'
              }}
            >
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ backgroundColor: '#1e293b', color: '#94a3b8', fontWeight: 700 }}>
                      #
                    </TableCell>
                    <TableCell sx={{ backgroundColor: '#1e293b', color: '#94a3b8', fontWeight: 700 }}>
                      Validation
                    </TableCell>
                    {columns.map((col) => (
                      <TableCell
                        key={col.key}
                        sx={{ backgroundColor: '#1e293b', color: '#cbd5e1', fontWeight: 700 }}
                      >
                        {col.label} {col.required && <span style={{ color: '#ef4444' }}>*</span>}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {validatedRows.slice(0, 50).map((row) => (
                    <TableRow
                      key={row.rowIndex}
                      hover
                      sx={{
                        backgroundColor: row.isValid ? 'inherit' : 'rgba(239, 68, 68, 0.08)'
                      }}
                    >
                      <TableCell sx={{ color: '#94a3b8', fontWeight: 600 }}>
                        {row.rowIndex}
                      </TableCell>
                      <TableCell>
                        {row.isValid ? (
                          <Chip label="Ready" size="small" color="success" sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }} />
                        ) : (
                          <Chip
                            label={row.errors[0] || 'Error'}
                            size="small"
                            color="error"
                            sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                          />
                        )}
                      </TableCell>
                      {columns.map((col) => (
                        <TableCell key={col.key} sx={{ color: '#f8fafc', fontSize: '0.82rem' }}>
                          {row.data[col.key] !== undefined && row.data[col.key] !== null
                            ? String(row.data[col.key])
                            : '-'}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* Upload in Progress */}
        {uploading && (
          <Box sx={{ width: '100%', py: 1 }}>
            <LinearProgress sx={{ borderRadius: 2, height: 6 }} />
            <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', mt: 1, color: '#60a5fa' }}>
              Importing records to database... Please wait.
            </Typography>
          </Box>
        )}
      </DialogContent>

      <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.08)' }} />

      {/* Dialog Actions */}
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={handleClose} disabled={uploading} sx={{ color: '#94a3b8', textTransform: 'none' }}>
          {uploadResult ? 'Close' : 'Cancel'}
        </Button>

        {!uploadResult && (
          <Button
            variant="contained"
            color="primary"
            onClick={handleUploadSubmit}
            disabled={parsedData.length === 0 || uploading || parsing}
            startIcon={uploading ? <CircularProgress size={16} color="inherit" /> : <UploadCloud size={16} />}
            sx={{
              borderRadius: 3,
              fontWeight: 700,
              px: 3,
              background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
              textTransform: 'none'
            }}
          >
            {uploading ? 'Importing...' : `Import ${parsedData.length} Records`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};
