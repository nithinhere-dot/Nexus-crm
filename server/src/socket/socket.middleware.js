import {parse} from 'cookie'

export const authenticateSocket = async(Socket,next)=>{
    try{
        const cookies = parse(Socket.handshake.headers.cookie || '');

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



    }
    catch(err){
        next(new Error('Unauthorized'))
    }
}