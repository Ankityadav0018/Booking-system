// Example: Fetch rooms dynamically (not used in this simple version)
fetch('/api/rooms')
  .then(res => res.json())
  .then(data => console.log(data));