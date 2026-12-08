
//register a new user

curl -i -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "testuser@example.com",
    "password": "YourNewTestPassword123"
  }'

  //login with the new user
  curl -i -c cookies.txt -b cookies.txt \
  -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "testuser@example.com",
    "password": "YourNewTestPassword123"
  }'




  //rotate the refresh token
  curl -i -b cookies.txt -c cookies.txt \
  -X POST http://localhost:5000/api/v1/auth/refresh


  curl -s -w "\nHTTP Status: %{http_code}\n" \
  -b cookies.txt -c cookies.txt \
  -X POST http://localhost:5000/api/v1/auth/refresh

  //logout the user
  curl -i -b cookies.txt -c cookies.txt \
  -X POST http://localhost:5000/api/v1/auth/logout

  //get the organizations for the user
  curl -i -b cookies.txt \
  http://localhost:5000/api/v1/organizations


  curl -s \
  http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5 \
  -b cookies.txt | jq