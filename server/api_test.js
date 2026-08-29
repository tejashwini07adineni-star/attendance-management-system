const http = require('http');

const loginData = JSON.stringify({
  username: 'admin',
  password: 'Admin@123'
});

const req = http.request('http://localhost:5000/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': loginData.length
  }
}, (res) => {
  let data = '';
  res.on('data', d => data += d);
  res.on('end', () => {
    const parsed = JSON.parse(data);
    const token = parsed.token;
    
    if (!token) {
      console.log('Login failed', data);
      return;
    }

    // Now fetch students
    http.get('http://localhost:5000/api/students', {
      headers: { 'Authorization': `Bearer ${token}` }
    }, (res2) => {
      let data2 = '';
      res2.on('data', d => data2 += d);
      res2.on('end', () => {
        console.log('--- STUDENTS RESPONSE ---');
        console.log(data2.substring(0, 500) + '...');
      });
    });

    // Now fetch faculty
    http.get('http://localhost:5000/api/faculty', {
      headers: { 'Authorization': `Bearer ${token}` }
    }, (res3) => {
      let data3 = '';
      res3.on('data', d => data3 += d);
      res3.on('end', () => {
        console.log('--- FACULTY RESPONSE ---');
        console.log(data3.substring(0, 500) + '...');
      });
    });
  });
});

req.write(loginData);
req.end();
