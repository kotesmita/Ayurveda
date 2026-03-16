require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
// Parse JSON and URL-encoded bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve the static frontend files
app.use(express.static(path.join(__dirname)));

// Nodemailer Transporter Setup for Real Emails
const transporter = nodemailer.createTransport({
    service: 'gmail', // Use 'gmail' or another service provider
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// Endpoint to get all products
app.get('/api/products', (req, res) => {
    fs.readFile(path.join(__dirname, 'products.json'), 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading products data:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
        res.json(JSON.parse(data));
    });
});

// Endpoint to get a single product by ID
app.get('/api/products/:id', (req, res) => {
    const id = parseInt(req.params.id);
    fs.readFile(path.join(__dirname, 'products.json'), 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading products data:', err);
            return res.status(500).json({ error: 'Internal Server Error' });
        }
        try {
            const products = JSON.parse(data);
            const product = products.find(p => p.id === id);
            
            if (product) {
                res.json(product);
            } else {
                res.status(404).json({ error: 'Product not found' });
            }
        } catch (parseError) {
            console.error('Error parsing JSON:', parseError);
            res.status(500).json({ error: 'Data parsing error' });
        }
    });
});

// Endpoint to handle contact form submissions
app.post('/api/contact', (req, res) => {
    const { name, email, message } = req.body;
    
    if (!name || !email || !message) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    const newMessage = {
        id: Date.now(),
        name,
        email,
        message,
        date: new Date().toLocaleString()
    };

    const messagesFile = path.join(__dirname, 'messages.json');
    
    fs.readFile(messagesFile, 'utf8', (err, data) => {
        let messages = [];
        if (!err && data) {
            try {
                messages = JSON.parse(data);
            } catch (e) {
                messages = [];
            }
        }
        
        messages.push(newMessage);
        
        fs.writeFile(messagesFile, JSON.stringify(messages, null, 4), (writeErr) => {
            if (writeErr) {
                console.error('Error saving message:', writeErr);
                return res.status(500).json({ error: 'Failed to save message' });
            }

            // Send Email Notification
            if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
                const mailOptions = {
                    from: `"${name}" <${process.env.EMAIL_USER}>`, // Needs to be an authenticated sender, often the EMAIL_USER itself
                    to: 'kotegamphu@gmail.com', // Sent to the requested admin email
                    replyTo: email, // If the admin hits 'Reply', it replies to the person who filled out the form
                    subject: 'New Contact Form Submission', 
                    text: `You have received a new message from ${name} (${email}):\n\n${message}`,
                    html: `<p>You have received a new message from <strong>${name}</strong> (${email}):</p><p>${message}</p>`
                };

                transporter.sendMail(mailOptions, (error, info) => {
                    if (error) {
                        return console.log('Error sending real email:', error);
                    }
                    console.log('Real email sent: %s', info.messageId);
                });
            } else {
                console.log('Notice: Email credentials not provided in .env, skipping real email delivery.');
            }

            res.status(201).json({ success: true, message: 'Message sent successfully' });
        });
    });
});

// Endpoint to get all registered messages for the Admin page
app.get('/api/messages', (req, res) => {
    fs.readFile(path.join(__dirname, 'messages.json'), 'utf8', (err, data) => {
        if (err) {
            // If file doesn't exist, just return empty array
            return res.json([]);
        }
        try {
            res.json(JSON.parse(data));
        } catch(e) {
            res.json([]);
        }
    });
});

// For any other route, redirect to index.html (useful if you ever use a frontend router)
// But for now, just let express.static handle standard HTML requests.

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
