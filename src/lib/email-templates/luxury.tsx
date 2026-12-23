import React from 'react'
import { Heading, Hr, Section, Text } from '@react-email/components'

/**
 * Shared luxury theme for customer emails — deep black + metallic gold,
 * matching the fpistor.com site design. Email-safe: inline styles only,
 * solid colors (no gradients/JS), readable in Gmail light and dark mode.
 */

export const gold = '#d4af37'
export const goldBright = '#e9cf7a'
export const goldBorder = '#57451a'
export const ink = '#f2ead6'
export const inkMuted = '#b3a888'

export const luxury = {
  main: {
    backgroundColor: '#050505',
    fontFamily: 'Tahoma, Arial, sans-serif',
    margin: 0,
    padding: '24px 12px',
  },
  container: {
    backgroundColor: '#0b0a07',
    border: `1px solid ${goldBorder}`,
    borderRadius: '18px',
    padding: '32px 28px',
    maxWidth: '600px',
    margin: '0 auto',
  },
  logo: {
    color: goldBright,
    fontSize: '30px',
    fontWeight: 'bold' as const,
    letterSpacing: '6px',
    margin: '0 0 6px',
    textAlign: 'center' as const,
  },
  tagline: {
    color: inkMuted,
    fontSize: '12px',
    letterSpacing: '2px',
    margin: '0 0 4px',
    textAlign: 'center' as const,
  },
  goldHr: {
    borderColor: gold,
    borderTopWidth: '2px',
    margin: '18px 0 22px',
  },
  hr: {
    borderColor: goldBorder,
    margin: '22px 0',
  },
  text: {
    fontSize: '15px',
    color: ink,
    textAlign: 'right' as const,
    lineHeight: '1.9',
  },
  box: {
    backgroundColor: '#141109',
    border: `1px solid ${goldBorder}`,
    borderRadius: '14px',
    padding: '18px',
    margin: '18px 0',
  },
  boxLabel: {
    fontSize: '12px',
    color: gold,
    letterSpacing: '1px',
    margin: '0 0 8px',
    textAlign: 'right' as const,
  },
  sectionTitle: {
    fontSize: '17px',
    fontWeight: 'bold' as const,
    color: goldBright,
    margin: '0 0 12px',
    textAlign: 'right' as const,
  },
  itemLine: {
    fontSize: '14px',
    color: ink,
    margin: '6px 0',
    textAlign: 'right' as const,
    lineHeight: '1.8',
  },
  totalLine: {
    fontSize: '18px',
    fontWeight: 'bold' as const,
    color: goldBright,
    margin: '14px 0 0',
    paddingTop: '12px',
    borderTop: `1px solid ${goldBorder}`,
    textAlign: 'right' as const,
  },
  button: {
    backgroundColor: gold,
    color: '#141005',
    padding: '14px 36px',
    borderRadius: '999px',
    fontWeight: 'bold' as const,
    fontSize: '15px',
    textDecoration: 'none',
    display: 'inline-block',
  },
  muted: {
    fontSize: '12px',
    color: inkMuted,
    textAlign: 'right' as const,
    lineHeight: '1.9',
  },
  footer: {
    fontSize: '12px',
    color: inkMuted,
    textAlign: 'center' as const,
    lineHeight: '1.9',
    margin: '4px 0 0',
  },
}

export function LuxuryHeader() {
  return (
    <Section>
      <Heading style={luxury.logo}>FPI STORE</Heading>
      <Text style={luxury.tagline}>اشتراكاتك الرقمية بين إيديك</Text>
      <Hr style={luxury.goldHr} />
    </Section>
  )
}

export function LuxuryFooter() {
  return (
    <Section>
      <Hr style={luxury.hr} />
      <Text style={luxury.footer}>
        للدعم: <span dir="ltr">netflxstor@gmail.com</span>
      </Text>
      <Text style={luxury.footer}>FPI STORE — شكراً لثقتك بنا</Text>
    </Section>
  )
}
