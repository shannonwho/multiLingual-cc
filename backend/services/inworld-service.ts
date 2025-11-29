import { InworldClient, InworldPacket } from '@inworld/nodejs-sdk';
import inworldConfig from '../config/inworld.js';
import { Language } from './user-service.js';

export interface InworldMessage {
  text: string;
  audio?: Buffer;
  emotions?: string[];
  conversationId?: string;
}

export class InworldService {
  private clients: Map<string, InworldClient> = new Map();

  /**
   * Get or create Inworld client for a specific session
   */
  private getClient(sessionId: string, language: Language): InworldClient {
    const existingClient = this.clients.get(sessionId);
    if (existingClient) {
      return existingClient;
    }

    // Determine scene based on language
    const sceneId = language === 'mandarin'
      ? inworldConfig.scenes.mandarin
      : inworldConfig.scenes.french;

    if (!sceneId) {
      throw new Error(`No scene configured for language: ${language}`);
    }

    // Create new client
    const client = new InworldClient()
      .setApiKey({
        key: inworldConfig.apiKey,
        secret: '', // If you have a secret, add it here
      })
      .setScene(sceneId)
      .setConfiguration({
        capabilities: {
          audio: true,
          emotions: true,
          interruptions: true,
          narratedActions: true,
        },
        // Language-specific configuration
        gameSessionId: sessionId,
      });

    this.clients.set(sessionId, client);
    return client;
  }

  /**
   * Send text message to Inworld AI
   */
  async sendText(
    sessionId: string,
    language: Language,
    text: string
  ): Promise<InworldMessage[]> {
    const client = this.getClient(sessionId, language);
    const responses: InworldMessage[] = [];

    return new Promise((resolve, reject) => {
      // Set up packet listener
      client.onMessage((packet: InworldPacket) => {
        if (packet.isText() && packet.text?.text) {
          responses.push({
            text: packet.text.text,
            conversationId: packet.packetId?.conversationId,
          });
        }

        if (packet.isAudio() && packet.audio?.chunk) {
          // Find corresponding text response and attach audio
          if (responses.length > 0) {
            const lastResponse = responses[responses.length - 1];
            if (!lastResponse.audio) {
              lastResponse.audio = Buffer.from(packet.audio.chunk);
            } else {
              lastResponse.audio = Buffer.concat([
                lastResponse.audio,
                Buffer.from(packet.audio.chunk),
              ]);
            }
          }
        }

        if (packet.isEmotion() && packet.emotions) {
          // Attach emotions to last response
          if (responses.length > 0) {
            const lastResponse = responses[responses.length - 1];
            lastResponse.emotions = packet.emotions.map((e: any) => e.behavior);
          }
        }
      });

      // Send text and wait for complete response
      client.sendText(text);

      // Set timeout to resolve after response is complete
      setTimeout(() => {
        resolve(responses);
      }, 2000); // Adjust timeout based on expected response time
    });
  }

  /**
   * Send audio message to Inworld AI
   */
  async sendAudio(
    sessionId: string,
    language: Language,
    audioBuffer: Buffer
  ): Promise<InworldMessage[]> {
    const client = this.getClient(sessionId, language);
    const responses: InworldMessage[] = [];

    return new Promise((resolve, reject) => {
      client.onMessage((packet: InworldPacket) => {
        if (packet.isText() && packet.text?.text) {
          responses.push({
            text: packet.text.text,
            conversationId: packet.packetId?.conversationId,
          });
        }

        if (packet.isAudio() && packet.audio?.chunk) {
          if (responses.length > 0) {
            const lastResponse = responses[responses.length - 1];
            if (!lastResponse.audio) {
              lastResponse.audio = Buffer.from(packet.audio.chunk);
            } else {
              lastResponse.audio = Buffer.concat([
                lastResponse.audio,
                Buffer.from(packet.audio.chunk),
              ]);
            }
          }
        }
      });

      // Send audio chunks
      const chunkSize = 1024;
      for (let i = 0; i < audioBuffer.length; i += chunkSize) {
        const chunk = audioBuffer.slice(i, i + chunkSize);
        client.sendAudio(chunk);
      }

      // Set timeout to resolve
      setTimeout(() => {
        resolve(responses);
      }, 3000);
    });
  }

  /**
   * Close session and clean up client
   */
  closeSession(sessionId: string): void {
    const client = this.clients.get(sessionId);
    if (client) {
      client.close();
      this.clients.delete(sessionId);
    }
  }

  /**
   * Get language code for Inworld AI
   */
  private getLanguageCode(language: Language): string {
    const languageCodes: Record<Language, string> = {
      mandarin: 'zh-CN',
      french: 'fr-FR',
    };
    return languageCodes[language];
  }

  /**
   * Initialize a conversation with context
   */
  async initializeConversation(
    sessionId: string,
    language: Language,
    userProfile?: {
      name: string;
      proficiencyLevel: string;
    }
  ): Promise<void> {
    const client = this.getClient(sessionId, language);

    // Set user configuration if provided
    if (userProfile) {
      client.setUser({
        fullName: userProfile.name,
        id: sessionId,
        profile: {
          fields: [
            {
              fieldId: 'proficiency_level',
              fieldValue: userProfile.proficiencyLevel,
            },
          ],
        },
      });
    }

    // Open connection
    await client.generateSessionToken();
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): string[] {
    return Array.from(this.clients.keys());
  }
}

// Singleton instance
export const inworldService = new InworldService();
