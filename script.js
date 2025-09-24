/**
 * Enhanced Financial Report Generator - Frontend JavaScript
 * UPDATED: API endpoint changed to Render deployment
 */

class FinancialReportApp {
    constructor() {
        this.API_BASE = 'https://ai-insight-generation-python.onrender.com';
        this.uploadedFiles = {};
        this.isProcessing = false;
        this.reportData = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkApiStatus();
        
        // Auto-check API status every 30 seconds
        setInterval(() => this.checkApiStatus(), 30000);
    }

    setupEventListeners() {
        // File upload handling
        const fileInputs = ['balance_sheet', 'cash_flow', 'profit_loss'];
        fileInputs.forEach(inputId => {
            const input = document.getElementById(inputId);
            const label = document.querySelector(`label[for="${inputId}"]`);
            const info = document.getElementById(`${inputId}_info`);

            input.addEventListener('change', (e) => {
                this.handleFileUpload(e, inputId, label, info);
            });

            // Drag and drop functionality
            label.addEventListener('dragover', (e) => {
                e.preventDefault();
                label.classList.add('drag-over');
            });

            label.addEventListener('dragleave', () => {
                label.classList.remove('drag-over');
            });

            label.addEventListener('drop', (e) => {
                e.preventDefault();
                label.classList.remove('drag-over');
                
                const files = e.dataTransfer.files;
                if (files.length > 0) {
                    input.files = files;
                    this.handleFileUpload({ target: input }, inputId, label, info);
                }
            });
        });

        // Form submission
        document.getElementById('uploadForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.processFiles();
        });

        // Button event listeners
        document.getElementById('clearBtn').addEventListener('click', () => {
            this.clearAllFiles();
        });

        document.getElementById('downloadPdfBtn').addEventListener('click', () => {
            this.downloadPdf();
        });

        document.getElementById('newReportBtn').addEventListener('click', () => {
            this.startNewReport();
        });

        document.getElementById('retryBtn').addEventListener('click', () => {
            this.hideError();
            this.showUpload();
        });
    }

    async checkApiStatus() {
        const statusElement = document.getElementById('statusText');
        const apiStatus = document.getElementById('apiStatus');
        
        try {
            // Use the specific api-status endpoint
            const response = await fetch(`${this.API_BASE}/api-status`, {
                method: 'GET',
                timeout: 10000 // Increased timeout for hosted API
            });

            if (response.ok) {
                const data = await response.json();
                statusElement.textContent = 'Online';
                apiStatus.classList.add('online');
                apiStatus.classList.remove('offline');
                console.log('API Status:', data);
            } else {
                throw new Error('API not responding');
            }
        } catch (error) {
            statusElement.textContent = 'Offline';
            apiStatus.classList.add('offline');
            apiStatus.classList.remove('online');
            console.error('API status check failed:', error);
        }
    }

    handleFileUpload(event, inputId, label, info) {
        const file = event.target.files[0];
        
        if (!file) {
            // File removed
            delete this.uploadedFiles[inputId];
            label.classList.remove('has-file');
            info.classList.remove('has-file');
            info.textContent = '';
            this.updateGenerateButton();
            return;
        }

        // Validate file type
        const allowedTypes = ['.xlsx', '.xls'];
        const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
        
        if (!allowedTypes.includes(fileExtension)) {
            this.showToast('Invalid file type', `Please upload Excel files (.xlsx or .xls) only`, 'error');
            event.target.value = '';
            return;
        }

        // Validate file size (16MB limit)
        const maxSize = 16 * 1024 * 1024;
        if (file.size > maxSize) {
            this.showToast('File too large', `File size must be less than 16MB`, 'error');
            event.target.value = '';
            return;
        }

        // Store file and update UI
        this.uploadedFiles[inputId] = file;
        label.classList.add('has-file');
        info.classList.add('has-file');
        info.innerHTML = `
            <i class="fas fa-check-circle"></i>
            ${file.name} (${this.formatFileSize(file.size)})
        `;

        this.updateGenerateButton();
        this.showToast('File uploaded', `${file.name} uploaded successfully`, 'success');
    }

    updateGenerateButton() {
        const generateBtn = document.getElementById('generateBtn');
        const requiredFiles = ['balance_sheet', 'cash_flow', 'profit_loss'];
        const allFilesUploaded = requiredFiles.every(fileType => this.uploadedFiles[fileType]);

        generateBtn.disabled = !allFilesUploaded || this.isProcessing;
        
        if (allFilesUploaded && !this.isProcessing) {
            generateBtn.classList.add('ready');
        } else {
            generateBtn.classList.remove('ready');
        }
    }

    clearAllFiles() {
        const fileInputs = ['balance_sheet', 'cash_flow', 'profit_loss'];
        
        fileInputs.forEach(inputId => {
            const input = document.getElementById(inputId);
            const label = document.querySelector(`label[for="${inputId}"]`);
            const info = document.getElementById(`${inputId}_info`);
            
            input.value = '';
            label.classList.remove('has-file');
            info.classList.remove('has-file');
            info.textContent = '';
        });

        this.uploadedFiles = {};
        this.updateGenerateButton();
        this.showToast('Files cleared', 'All files have been cleared', 'warning');
    }

    async processFiles() {
        if (this.isProcessing) return;

        this.isProcessing = true;
        this.showLoading();

        const formData = new FormData();
        const requiredFiles = ['balance_sheet', 'cash_flow', 'profit_loss'];

        // Add files to form data
        requiredFiles.forEach(fileType => {
            if (this.uploadedFiles[fileType]) {
                formData.append(fileType, this.uploadedFiles[fileType]);
            }
        });

        try {
            // Update loading messages
            this.updateLoadingProgress('Uploading files to cloud server...', 20);

            // Debug logging
            const processUrl = `${this.API_BASE}/process`;
            console.log('Making POST request to:', processUrl);
            console.log('FormData contents:', Array.from(formData.entries()));

            const response = await fetch(processUrl, {
                method: 'POST',
                body: formData,
                headers: {
                    // Don't set Content-Type for FormData, let browser set it with boundary
                },
                // Increased timeout for cloud processing
                signal: AbortSignal.timeout(300000) // 5 minutes timeout
            });

            this.updateLoadingProgress('Analyzing financial data...', 50);

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }

            this.updateLoadingProgress('Generating charts and insights...', 80);

            const result = await response.json();

            if (!result.success) {
                throw new Error(result.error || 'Unknown error occurred');
            }

            this.updateLoadingProgress('Finalizing report...', 100);

            // Store report data for downloads
            this.reportData = result;

            // Show download interface
            setTimeout(() => {
                this.showDownloadInterface(result);
                this.showToast('Report generated', 'Financial report generated successfully!', 'success');
            }, 500);

        } catch (error) {
            console.error('Processing error:', error);
            let errorMessage = error.message;
            
            // Handle common cloud API errors
            if (error.name === 'TimeoutError') {
                errorMessage = 'Request timed out. The server might be processing a large file. Please try again.';
            } else if (error.message.includes('Failed to fetch')) {
                errorMessage = 'Unable to connect to the server. Please check your internet connection and try again.';
            }
            
            this.showError(errorMessage);
            this.showToast('Generation failed', errorMessage, 'error');
        } finally {
            this.isProcessing = false;
            this.updateGenerateButton();
        }
    }

    // Show download interface with correct method names
    showDownloadInterface(result) {
        this.hideAllSections();
        const resultsSection = document.getElementById('resultsSection');
        const reportContent = document.getElementById('reportContent');
        
        // Create download interface with FIXED onclick handlers
        reportContent.innerHTML = `
            <div style="text-align: center; padding: 40px; background: #f8f9fa; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                <i class="fas fa-check-circle" style="font-size: 48px; color: #28a745; margin-bottom: 20px;"></i>
                <h3 style="margin-bottom: 15px; color: #2c3e50;">Financial Report Generated Successfully!</h3>
                <p style="margin-bottom: 25px; color: #6c757d; font-size: 16px;">Your comprehensive financial analysis is ready for download.</p>
                
                <div style="display: flex; gap: 15px; justify-content: center; flex-wrap: wrap; margin-bottom: 25px;">
                    ${result.result && result.result.pdf_url ? `
                    <button onclick="app.downloadPdf()" class="download-btn pdf-btn">
                        <i class="fas fa-file-pdf"></i>
                        <span>Download PDF Report</span>
                    </button>
                    ` : ''}
                    <button onclick="app.previewReport()" class="download-btn preview-btn">
                        <i class="fas fa-eye"></i>
                        <span>Preview Report</span>
                    </button>
                    <button onclick="app.startNewReport()" class="download-btn new-report-btn">
                        <i class="fas fa-plus"></i>
                        <span>Generate New Report</span>
                    </button>
                </div>
                
                <div style="background: #e8f5e8; padding: 20px; border-radius: 6px; text-align: left; max-width: 600px; margin: 0 auto;">
                    <p style="margin: 0 0 10px 0; color: #155724; font-weight: bold;"><i class="fas fa-star"></i> Report Features:</p>
                    <ul style="margin: 0; padding-left: 20px; color: #155724;">
                        ${result.result && result.result.features ? result.result.features.map(feature => `<li style="margin: 5px 0;">${feature}</li>`).join('') : `
                            <li style="margin: 5px 0;">CPA-level financial analysis</li>
                            <li style="margin: 5px 0;">Executive insights and recommendations</li>
                            <li style="margin: 5px 0;">Professional HTML formatting</li>
                            <li style="margin: 5px 0;">Comprehensive data visualization</li>
                        `}
                    </ul>
                </div>
                
                ${result.result && result.result.api_status ? `
                <div style="margin-top: 15px; padding: 15px; background: #d1ecf1; border-radius: 6px; font-size: 14px; color: #0c5460;">
                    <i class="fas fa-info-circle"></i> AI Analysis: ${result.result.api_status.ai_analysis || 'Enabled'} | 
                    PDF Generation: ${result.result.api_status.pdf_generation || 'Available'}
                </div>
                ` : ''}
            </div>
        `;
        
        // Add CSS for download buttons
        this.addDownloadButtonStyles();
        
        resultsSection.style.display = 'block';
        
        // Scroll to top of results
        resultsSection.scrollIntoView({ behavior: 'smooth' });
    }

    // Enhanced CSS for download buttons
    addDownloadButtonStyles() {
        if (!document.getElementById('download-btn-styles')) {
            const style = document.createElement('style');
            style.id = 'download-btn-styles';
            style.textContent = `
                .download-btn {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    padding: 12px 24px;
                    border: none;
                    border-radius: 6px;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.3s ease;
                    text-decoration: none;
                    min-width: 160px;
                    justify-content: center;
                    font-family: inherit;
                }
                
                .pdf-btn {
                    background: linear-gradient(135deg, #dc3545, #c82333);
                    color: white;
                    border: 2px solid #dc3545;
                }
                
                .preview-btn {
                    background: linear-gradient(135deg, #6c757d, #5a6268);
                    color: white;
                    border: 2px solid #6c757d;
                }
                
                .new-report-btn {
                    background: linear-gradient(135deg, #007bff, #0056b3);
                    color: white;
                    border: 2px solid #007bff;
                }
                
                .download-btn:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
                    opacity: 0.9;
                }
                
                .download-btn:active {
                    transform: translateY(0);
                }
                
                .download-btn i {
                    font-size: 16px;
                }
                
                @media (max-width: 768px) {
                    .download-btn {
                        width: 100%;
                        margin-bottom: 10px;
                    }
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Download PDF method with cloud API support
    downloadPdf() {
        try {
            console.log('Download PDF called, reportData:', this.reportData);
            
            if (this.reportData && this.reportData.result && this.reportData.result.pdf_url) {
                const pdfUrl = this.reportData.result.pdf_url;
                console.log('PDF URL found:', pdfUrl);
                
                // Create download link for cloud API
                const link = document.createElement('a');
                link.href = `${this.API_BASE}/download/pdf?url=${encodeURIComponent(pdfUrl)}`;
                link.download = `financial_report_${new Date().getTime()}.pdf`;
                link.style.display = 'none';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                this.showToast('Download started', 'PDF report download has started', 'success');
            } else {
                console.log('No PDF URL available, trying direct download...');
                // Try direct PDF download endpoint
                const link = document.createElement('a');
                link.href = `${this.API_BASE}/download/pdf`;
                link.download = `financial_report_${new Date().getTime()}.pdf`;
                link.style.display = 'none';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                this.showToast('Download started', 'Attempting PDF download...', 'success');
            }
        } catch (error) {
            console.error('PDF download error:', error);
            this.showToast('Download error', 'Failed to download PDF report', 'error');
        }
    }

    // Preview report in new tab
    previewReport() {
        try {
            const previewUrl = `${this.API_BASE}/preview/html`;
            console.log('Opening preview at:', previewUrl);
            window.open(previewUrl, '_blank');
            this.showToast('Preview opened', 'Report preview opened in new tab', 'success');
        } catch (error) {
            console.error('Preview error:', error);
            this.showToast('Preview error', 'Failed to open report preview', 'error');
        }
    }

    updateLoadingProgress(message, progress) {
        const loadingText = document.getElementById('loadingText');
        const progressFill = document.getElementById('progressFill');
        
        if (loadingText) loadingText.textContent = message;
        if (progressFill) progressFill.style.width = `${progress}%`;
    }

    showLoading() {
        this.hideAllSections();
        document.getElementById('loadingSection').style.display = 'block';
        this.updateLoadingProgress('Preparing to process files...', 0);
    }

    showError(message) {
        this.hideAllSections();
        const errorSection = document.getElementById('errorSection');
        const errorMessage = document.getElementById('errorMessage');
        
        errorMessage.textContent = message;
        errorSection.style.display = 'block';
    }

    showUpload() {
        this.hideAllSections();
        document.getElementById('uploadSection').style.display = 'block';
    }

    hideError() {
        document.getElementById('errorSection').style.display = 'none';
    }

    hideAllSections() {
        const sections = ['uploadSection', 'loadingSection', 'resultsSection', 'errorSection'];
        sections.forEach(sectionId => {
            document.getElementById(sectionId).style.display = 'none';
        });
    }

    startNewReport() {
        this.uploadedFiles = {};
        this.reportData = null;
        this.clearAllFiles();
        this.showUpload();
        this.showToast('New report', 'Ready to generate a new report', 'success');
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    showToast(title, message, type = 'success') {
        const toastContainer = document.getElementById('toastContainer');
        if (!toastContainer) {
            console.warn('Toast container not found');
            return;
        }
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let icon;
        switch (type) {
            case 'success':
                icon = 'fas fa-check-circle';
                break;
            case 'error':
                icon = 'fas fa-exclamation-circle';
                break;
            case 'warning':
                icon = 'fas fa-exclamation-triangle';
                break;
            default:
                icon = 'fas fa-info-circle';
        }

        toast.innerHTML = `
            <i class="${icon}"></i>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
        `;

        toastContainer.appendChild(toast);

        // Auto remove toast after 5 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 5000);

        // Allow manual removal by clicking
        toast.addEventListener('click', () => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        });
    }
}

// Initialize the application when DOM is loaded and make it globally accessible
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new FinancialReportApp();
    window.app = app; // Make globally accessible for onclick handlers
    
    console.log('Financial Report App initialized with Render API');
    console.log('API Base:', app.API_BASE);
});

// Add error handling
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});