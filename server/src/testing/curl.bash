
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


  //get all customers for an organization
  curl -s \
  http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5 \
  -b cookies.txt | jq


  //get all customers for an organization with a limit of 10 and page 2
  curl -s \
  "http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5?page=2&limit=10" \
  -b cookies.txt | jq

  //get all customers for an organization with a limit of 500
  curl -s \
  "http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5?limit=500" \
  -b cookies.txt | jq


  //update a customer
  curl -s -X PATCH \
  "http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5/6b17edda0c87d1f762916fea" \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "9876543210"
  }' | jq


  curl -s -X DELETE \
  "http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5/6b17edda0c87d1f762916fea" \
  -b cookies.txt | jq


  curl -s \
  "http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5?search=john" \
  -b cookies.txt | jq

  curl -s \
  "http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5?status=active&search=john&page=1&limit=10&sortBy=createdAt&sortOrder=asc" \
  -b cookies.txt | jq

  curl -i -b cookies.txt \
"http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5?status=active&assignedTo=unassigned&source=referral"


curl -i -b cookies.txt \
"http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5?status=active&createdBy=6b181003ea3b35a56cfffc0d&search=John&sortBy=name&sortOrder=asc"

curl -i -b cookies.txt \
"http://localhost:5000/api/v1/customers/6b16db8410a3649df922d5e5?assignedTo=unassigned&page=1&limit=1"

curl -i -X POST http://localhost:5000/api/v1/leads/6b16db8410a3649df922d5e5 \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Nithin Doe",
    "email": "john@example.com",
    "phone": "9876543210",
    "company": "Tech Solutions",
    "jobTitle": "Software Engineer",
    "source": "website"
  }'


  curl -X POST http://localhost:5000/api/v1/deals/6b16db8410a3649df922d5e5 \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Website Development Project",
    "customer": "6b17edda0c87d1f762916fea",
    "value": 150000,
    "currency": "INR",
    "stage": "qualification",
    "expectedCloseDate": "2027-03-31T00:00:00.000Z",
    "description": "Development of a business website"
  }' | jq