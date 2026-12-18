import * as cookie from "cookie";
import { isSessionActive } from '../services/refresh-token.service.js';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/user.js';

export const authenticateSocket = async(socket,next)=>{
    try{
        const cookies = cookie.parseCookie(socket.handshake.headers.cookie || '');

        const accessToken = cookies['access_token'];

        if(!accessToken){
            throw new Error('Unauthorized')
        }

        // Verify the access token and extract user information
        const payload = jwt.verify(accessToken, env.JWT_SECRET, {
            issuer: "nexus-crm",
            audience: "nexus-crm-client",
        });

        if (!payload.sub || !payload.sid) {
            throw new Error('Unauthorized')
        }

        const sessionActive = await isSessionActive(
            payload.sub,
            payload.sid
        );

        if (!sessionActive) {
            throw new Error('Unauthorized')
        }

        const user = await User.findById(payload.sub).select('+isActive');

        if(!user || !user.isActive){
            throw new Error('Unauthorized')
        }

        socket.data.user = {
            id: payload.sub,
            sessionId: payload.sid,
        };

        next();

    }
    catch(err){
        next(new Error('Unauthorized'))
    }
}