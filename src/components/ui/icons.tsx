import React from 'react'

type IconProps = React.SVGProps<SVGSVGElement>

const Icon = ({testId, children, ...props}: IconProps & {testId: string}) =>
  <svg data-testid={testId} viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" {...props}>
    {children}
  </svg>

export const MenuIcon = (props: IconProps) =>
  <Icon testId="MenuIcon" {...props}><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></Icon>

export const SettingsIcon = (props: IconProps) =>
  <Icon testId="SettingsIcon" {...props}>
    <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 0 0-.61.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.3.61.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.05.24.26.42.5.42h3.84c.24 0 .45-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.48 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>
  </Icon>

export const CheckIcon = (props: IconProps) =>
  <Icon testId="CheckIcon" {...props}><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></Icon>
