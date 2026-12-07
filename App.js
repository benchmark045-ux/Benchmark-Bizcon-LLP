const queryForm = document.querySelector('#queryForm');

if (queryForm) {
  queryForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const payload = Object.fromEntries(new FormData(queryForm).entries());

    try {
      const response = await fetch('http://localhost:3000/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        console.error('Server error:', data.error || data);
        return;
      }

      console.log('Saved to BB_ENQUIRIES:', data);
      queryForm.reset();
    } catch (err) {
      console.error('Network error:', err);
    }
  });
}