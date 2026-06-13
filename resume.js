checkAuth();

const resumeForm = document.getElementById('resume-form');
if(resumeForm) {
    resumeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const fileInput = document.getElementById('resume-file');
        const file = fileInput.files[0];
        
        if(!file) {
            showMessage('error-msg', 'Please select a file', true);
            return;
        }

        const formData = new FormData();
        formData.append('resume', file);

        try {
            const res = await fetch(`${API_URL}/resume/upload`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: formData
            });

            const data = await res.json();

            if (res.ok) {
                showMessage('success-msg', `Resume uploaded! ATS Score: ${data.atsScore}`);
                setTimeout(() => {
                    window.location.href = '/profile.html';
                }, 1500);
            } else {
                showMessage('error-msg', data.message || 'Upload failed', true);
            }
        } catch (error) {
            showMessage('error-msg', 'Network error', true);
        }
    });
}
